// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { query, type HookCallback, type SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import type { CrossAgentOutcome, CrossAgentRunner, CrossAgentSink, CrossAgentSpec } from '../ports/cross-agent'
import { parseSubAgentRuns } from '../history/subagent-transcripts'
import { logger } from '../platform/logger'
import { resultErrorText, resultIndicatesFailure } from './messages'
import { loginShellEnvReady, makeClaudeSpawn, resolveClaudeBinary, sdkSpawnEnv } from './env'
import { ActionTracker, type ToolResultBlock, type ToolUseBlock } from './turn/actions'
import { SDK_EFFORT } from './turn/options'

const log = logger('agent/cross-agent')

const READ_TOOLS = ['Read', 'Glob', 'Grep']

export const READ_ONLY_REFUSAL = "This background agent only reads: it can't change files, and nobody is here to approve anything."

const onlyReads: HookCallback = async (input) =>
  'tool_name' in input && READ_TOOLS.includes(input.tool_name)
    ? {}
    : { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: READ_ONLY_REFUSAL } }

interface Usage {
  input_tokens?: number
  output_tokens?: number
  cache_read_input_tokens?: number | null
  cache_creation_input_tokens?: number | null
}

const contextTokens = (u: Usage | undefined): number =>
  (u?.input_tokens ?? 0) + (u?.output_tokens ?? 0) + (u?.cache_read_input_tokens ?? 0) + (u?.cache_creation_input_tokens ?? 0)

class ClaudeCrossRun {
  private readonly frames: string[] = []
  private readonly actions: ActionTracker
  private readonly startedAt = Date.now()
  private tokens = 0
  private toolUses = 0
  private lastTool: string | undefined
  private lastText = ''
  private result: { ok: boolean; text: string } | undefined

  public constructor(
    private readonly spec: CrossAgentSpec,
    private readonly sink: CrossAgentSink
  ) {
    this.actions = new ActionTracker({ emit: sink.emit, sessionId: spec.parentSessionId, cwd: spec.cwd, taskMap: new Map() })
  }

  public route(m: SDKMessage): void {
    if (m.type === 'assistant' && m.parent_tool_use_id === null) return this.assistant(m)
    if (m.type === 'user' && m.parent_tool_use_id === null) return this.user(m)
    if (m.type === 'result') this.result = resultIndicatesFailure(m) ? { ok: false, text: resultErrorText(m) ?? '' } : { ok: true, text: m.subtype === 'success' ? m.result : '' }
  }

  public outcome(stopped: boolean, failure?: string): CrossAgentOutcome {
    const history = parseSubAgentRuns(this.frames.join('\n'))[this.spec.taskId] ?? []
    const usage = this.usage()
    if (stopped) return { status: 'stopped', text: this.lastText, history, usage }
    if (this.result?.ok) return { status: 'completed', text: this.result.text || this.lastText, history, usage }
    return { status: 'failed', text: this.result?.text || failure || 'It ended without a reply.', history, usage }
  }

  private assistant(m: Extract<SDKMessage, { type: 'assistant' }>): void {
    this.record(m)
    this.tokens = contextTokens(m.message.usage as Usage) || this.tokens
    const { parentSessionId: sessionId, taskId: parentId } = this.spec
    for (const block of m.message.content) {
      if (block.type === 'text' && block.text.trim()) {
        this.lastText = block.text
        this.sink.emit({ type: 'subagent.text', sessionId, parentId, text: block.text })
      }
      if (block.type === 'tool_use') {
        this.toolUses += 1
        this.lastTool = block.name
        this.actions.onToolUse(block as ToolUseBlock, parentId)
      }
    }
    this.sink.progress(this.usage(), this.lastTool)
  }

  private user(m: Extract<SDKMessage, { type: 'user' }>): void {
    this.record(m)
    const content = m.message.content
    if (!Array.isArray(content)) return
    for (const block of content) if (block.type === 'tool_result') this.actions.onToolResult(block as ToolResultBlock, m.tool_use_result)
  }

  private record(m: SDKMessage): void {
    this.frames.push(JSON.stringify({ ...m, parent_tool_use_id: this.spec.taskId }))
  }

  private usage() {
    return { totalTokens: this.tokens, toolUses: this.toolUses, durationMs: Date.now() - this.startedAt }
  }
}

export async function runClaudeCrossAgent(spec: CrossAgentSpec, sink: CrossAgentSink): Promise<CrossAgentOutcome> {
  const run = new ClaudeCrossRun(spec, sink)
  const abort = new AbortController()
  const stop = (): void => abort.abort()
  spec.signal.addEventListener('abort', stop, { once: true })
  let stderr = ''
  try {
    await loginShellEnvReady()
    const handle = query({
      prompt: spec.prompt,
      options: {
        cwd: spec.cwd,
        model: spec.model,
        persistSession: false,
        systemPrompt: { type: 'preset', preset: 'claude_code' },
        settingSources: ['user', 'project', 'local'],
        strictMcpConfig: true,
        mcpServers: {},
        tools: READ_TOOLS,
        permissionMode: 'default',
        canUseTool: async () => ({ behavior: 'deny', message: READ_ONLY_REFUSAL }),
        hooks: { PreToolUse: [{ hooks: [onlyReads] }] },
        thinking: { type: 'adaptive', display: 'summarized' },
        effort: SDK_EFFORT[spec.effort],
        abortController: abort,
        pathToClaudeCodeExecutable: resolveClaudeBinary(),
        spawnClaudeCodeProcess: makeClaudeSpawn((chunk) => (stderr = (stderr + chunk).slice(-2000))),
        env: sdkSpawnEnv({}, 'main')
      }
    })
    for await (const m of handle) run.route(m)
    return run.outcome(spec.signal.aborted)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    if (!spec.signal.aborted) log.warn(`[${spec.parentSessionId.slice(0, 8)}] cross agent ${spec.taskId} failed: ${message}`, stderr.trim())
    return run.outcome(spec.signal.aborted, message)
  } finally {
    spec.signal.removeEventListener('abort', stop)
  }
}

export const claudeCrossAgents: CrossAgentRunner = { runCrossAgent: runClaudeCrossAgent }
