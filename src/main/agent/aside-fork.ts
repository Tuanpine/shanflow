// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  query,
  type CanUseTool,
  type HookCallback,
  type Options,
  type Query,
  type SDKMessage,
  type SDKPartialAssistantMessage,
  type SDKUserMessage
} from '@anthropic-ai/claude-agent-sdk'
import { asideImages, type AsideQuestion } from '@shared/protocol'
import type { AsideFork, AsideForkParams, AsideStream } from '../ports/aside-fork'
import type { AsideAnswer, StartTurnParams } from '../ports/agent-run'
import { createInputQueue } from '../input-queue'
import { ASIDE_TOOL_DENIED, asideForkMessage, cleanAside } from '../prompts/aside'
import { logger } from '../platform/logger'
import { AsideFolders } from './aside-folders'
import { AsideToolPolicy } from './aside-tool-policy'
import { createBrowserServer } from './browser-tools'
import { loginShellEnvReady } from './env'
import { createMessageBus } from './message-bus'
import { buildUserMessage } from './messages'
import { STUCK_MCP_SERVERS, mcpGateNeeded, waitForMcpReady } from './mcp-ready'
import { createTerminalServer } from './terminal-tools'
import { createComputerServer } from './computer-tools'
import { buildTurnOptions, turnSpawnEnv } from './turn/options'

const log = logger('agent/aside-fork')

const denyTool: CanUseTool = async () => ({ behavior: 'deny', message: ASIDE_TOOL_DENIED })

const denyEveryTool: HookCallback = async () => ({
  hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: ASIDE_TOOL_DENIED }
})

type InertParams = Omit<AsideForkParams, 'resume'> & Pick<StartTurnParams, 'resume'>

interface ToolGuard {
  canUseTool: CanUseTool
  hooks: NonNullable<Options['hooks']>
}

const DENY_EVERY_TOOL: ToolGuard = { canUseTool: denyTool, hooks: { PreToolUse: [{ hooks: [denyEveryTool] }] } }

export function asideForkOptions(
  params: AsideForkParams,
  abort: AbortController,
  onStderr: (chunk: string) => void,
  policy: AsideToolPolicy
): Options {
  return {
    ...inertSessionOptions(params, abort, onStderr, { canUseTool: policy.canUseTool, hooks: policy.hooks() }),
    ...(params.resume ? { forkSession: true } : {}),
    persistSession: false
  }
}

export function inertSessionOptions(
  params: InertParams,
  abort: AbortController,
  onStderr: (chunk: string) => void,
  guard: ToolGuard = DENY_EVERY_TOOL
): Options {
  const turn = inertTurnParams(params)
  return {
    ...buildTurnOptions(turn, {
      bypass: false,
      sdkModel: params.model,
      canUseTool: guard.canUseTool,
      messageBus: createMessageBus(params.appTools, params.sessionId),
      browser: createBrowserServer(params.appTools, params.sessionId),
      terminal: createTerminalServer(params.appTools, params.sessionId),
      computer: createComputerServer(params.appTools, params.sessionId),
      abort,
      onStderr,
      onCompactSummary: () => undefined
    }),
    env: turnSpawnEnv(turn),
    allowedTools: [],
    hooks: guard.hooks
  }
}

function inertTurnParams(params: InertParams): StartTurnParams {
  return {
    ...params,
    engine: 'claude',
    prompt: '',
    permissionMode: 'default',
    emit: () => undefined,
    status: { turnAnnounced: () => undefined, turnSettled: () => undefined },
    requestPermission: async () => ({ decision: 'deny', classification: 'user_reject' }),
    askQuestion: async () => null,
    onAgentSessionId: () => undefined
  }
}

interface OpenAsk {
  stream: AsideStream
  texts: string[]
  streamed: boolean
  spent: number
  settle(answer: AsideAnswer | null): void
}

export class SdkAsideFork implements AsideFork {
  public readonly ready: Promise<void>
  private readonly abort = new AbortController()
  private readonly input = createInputQueue<SDKUserMessage>(undefined, { held: true })
  private readonly tag: string
  private handle: Query | undefined
  private open: OpenAsk | undefined
  private asked = false
  private abandoned = false
  private shut = false
  private stderrTail = ''
  private readonly policy: AsideToolPolicy

  public constructor(private readonly params: AsideForkParams) {
    this.tag = `[${params.sessionId.slice(0, 8)}]`
    const folders = new AsideFolders(params.cwd, [...(params.additionalDirectories ?? []), ...(params.extraDirs ?? [])])
    this.policy = new AsideToolPolicy(folders, () => this.open?.stream)
    this.ready = this.start()
    this.ready.catch((e: unknown) => {
      if (!this.shut) log.warn(`${this.tag} aside fork did not come up: ${errorText(e)}`, this.stderrTail.trim())
      this.close()
    })
  }

  public get closed(): boolean {
    return this.shut
  }

  public async ask(ask: AsideQuestion, stream: AsideStream): Promise<AsideAnswer | null> {
    try {
      await this.ready
    } catch {
      return null
    }
    if (this.shut || this.abandoned || this.open || stream.signal.aborted) return null
    const message = asideForkMessage(ask, !this.asked)
    const images = this.asked ? ask.images : asideImages(ask)
    this.asked = true
    const t0 = Date.now()
    const answer = await new Promise<AsideAnswer | null>((resolve) => {
      const onAbort = (): void => {
        this.abandoned = true
        void this.handle?.interrupt().catch(() => undefined)
        settle(null)
      }
      const settle = (a: AsideAnswer | null): void => {
        stream.signal.removeEventListener('abort', onAbort)
        if (this.open === pending) this.open = undefined
        resolve(a)
      }
      const pending: OpenAsk = { stream, texts: [], streamed: false, spent: 0, settle }
      this.open = pending
      stream.signal.addEventListener('abort', onAbort, { once: true })
      this.input.enqueue(buildUserMessage(message, images, ''))
    })
    if (answer) log.info(`${this.tag} aside answered on the fork in ${Date.now() - t0} ms (cache write ${answer.tokens})`)
    return answer
  }

  public close(): void {
    if (this.shut) return
    this.shut = true
    this.input.close()
    this.abort.abort()
    this.open?.settle(null)
  }

  private async start(): Promise<void> {
    const t0 = Date.now()
    await loginShellEnvReady()
    if (this.shut) throw new Error('closed before it spawned')
    const onStderr = (chunk: string): void => {
      this.stderrTail = (this.stderrTail + chunk).slice(-2000)
    }
    const options = asideForkOptions(this.params, this.abort, onStderr, this.policy)
    const handle = query({ prompt: this.input.iterable, options })
    this.handle = handle
    void this.consume(handle)
    const outcome = !mcpGateNeeded(options.env ?? {}) ? 'ready' : await waitForMcpReady({
      getStatus: () => handle.mcpServerStatus(),
      aborted: () => this.shut,
      expected: this.params.expectedMcpServers ?? [],
      stuck: STUCK_MCP_SERVERS
    })
    if (this.shut) throw new Error('closed before it was ready')
    if (outcome === 'timeout') log.warn(`${this.tag} aside fork: MCP not settled — asking anyway (may miss the cache)`)
    log.info(`${this.tag} aside fork up in ${Date.now() - t0} ms`)
    this.input.release()
  }

  private async consume(handle: Query): Promise<void> {
    try {
      for await (const m of handle) this.route(m)
    } catch (e) {
      if (!this.shut) log.warn(`${this.tag} aside fork ended: ${errorText(e)}`, this.stderrTail.trim())
    } finally {
      this.close()
    }
  }

  private route(m: SDKMessage): void {
    const open = this.open
    if (!open) return
    if (m.type === 'stream_event' && m.parent_tool_use_id === null) streamText(open, m.event)
    else if (m.type === 'assistant' && m.parent_tool_use_id === null) collectTexts(open, m.message.content)
    else if (m.type === 'result') open.settle(m.subtype === 'success' ? answerOf(open.texts, m.usage.cache_creation_input_tokens) : null)
  }
}

function streamText(open: OpenAsk, event: SDKPartialAssistantMessage['event']): void {
  if (event.type === 'message_start') {
    open.spent += event.message.usage.cache_creation_input_tokens ?? 0
    if (open.spent) open.stream.onTokens(open.spent)
  }
  if (event.type === 'content_block_start' && event.content_block.type === 'text' && open.streamed) open.stream.onDelta('\n\n')
  if (event.type !== 'content_block_delta' || event.delta.type !== 'text_delta') return
  open.streamed = true
  open.stream.onDelta(event.delta.text)
}

function collectTexts(open: OpenAsk, content: ReadonlyArray<{ type: string; text?: string }>): void {
  if (content.some((c) => c.type === 'tool_use')) open.texts = []
  else open.texts.push(...content.flatMap((c) => (c.type === 'text' && c.text ? [c.text] : [])))
}

function answerOf(texts: string[], cacheWrite: number): AsideAnswer | null {
  const text = cleanAside(texts.join('\n\n'))
  return text === null ? null : { text, tokens: cacheWrite }
}

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e))

export function openAsideFork(params: AsideForkParams): AsideFork {
  return new SdkAsideFork(params)
}
