// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { codexThreadId } from '@shared/codex'
import type { AsideLookup, AsideQuestion, PromptImage } from '@shared/protocol'
import { logger } from '../platform/logger'
import { lookupsOf } from './aside-lookups'
import type { AsideAnswer, AsideStream, CodexAsideSource } from '../ports'
import { ASIDE_SIDE_BOUNDARY, asideSideQuestion, cleanAside } from '../prompts/aside'
import type { ThreadAppTools } from './mcp/thread-app-tools'
import { threadConfig, userInput } from './options'
import { failClosedReply } from './server-requests'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { ServerRequest } from './server/protocol/ServerRequest'
import type { JsonValue } from './server/protocol/serde_json/JsonValue'
import type { Thread } from './server/protocol/v2/Thread'
import type { ThreadItem } from './server/protocol/v2/ThreadItem'
import type { TokenUsageBreakdown } from './server/protocol/v2/TokenUsageBreakdown'
import type { RpcConnection, ServerRequestReply } from './server/rpc'
import type { ThreadListener, ThreadRouter } from './thread-router'

const log = logger('codex/side-fork')

export interface SideForkDeps {
  rpc(): Promise<RpcConnection>
  router: Pick<ThreadRouter, 'attach' | 'forget'>
  appTools: Pick<ThreadAppTools, 'open'>
}

type Role = 'developer' | 'user' | 'assistant'

interface Side {
  id: string
  of: string
  effort?: Thread['reasoningEffort'] | undefined
}

const message = (role: Role, text: string, images: PromptImage[] = []): JsonValue => ({
  type: 'message',
  role,
  content: [
    { type: role === 'assistant' ? 'output_text' : 'input_text', text },
    ...images.map((i) => ({ type: 'input_image', image_url: `data:${i.mediaType};base64,${i.data}` }))
  ]
})

export class CodexSideFork {
  public constructor(private readonly deps: SideForkDeps) {}

  public async ask(sessionId: string, source: CodexAsideSource, ask: AsideQuestion, stream: AsideStream): Promise<AsideAnswer | null> {
    const { signal } = stream
    try {
      const rpc = await this.deps.rpc()
      const open = 'thread' in source ? await forkOf(rpc, source.thread) : freshIn(rpc, source.cwd)
      const tools = await this.deps.appTools.open(sessionId, source.nextStepsOff)
      try {
        if (signal.aborted) return null
        return await this.askOn(rpc, await open(tools.config), ask, stream)
      } finally {
        tools.discard()
      }
    } catch (err) {
      if (!signal.aborted) log.warn(`[${sessionId.slice(0, 8)}] side fork failed: ${errorText(err)}`)
      return null
    }
  }

  private async askOn(rpc: RpcConnection, side: Side, ask: AsideQuestion, stream: AsideStream): Promise<AsideAnswer | null> {
    const { signal } = stream
    const reply = new ForkReply(stream)
    const detach = this.deps.router.attach(side.id, reply)
    const cancel = (): void => reply.cancel()
    signal.addEventListener('abort', cancel, { once: true })
    let running: string | undefined
    try {
      const { question, history } = asideSideQuestion(ask, 'codex')
      const items = [message('developer', ASIDE_SIDE_BOUNDARY), ...history.flatMap((x) => [message('user', x.question, x.images), message('assistant', x.response)])]
      await rpc.request('thread/inject_items', { threadId: side.id, items })
      if (signal.aborted) return null
      const effort = side.effort ? { effort: side.effort } : {}
      const input = userInput(question, ask.images)
      running = (await rpc.request('turn/start', { threadId: side.id, input, ...effort, summary: 'auto' })).turn.id
      const text = await reply.done
      const u = reply.usage
      if (u) log.info(`aside on ${side.of}: last request ${u.inputTokens} in (${u.cachedInputTokens} cached), ${u.outputTokens} out`)
      return text === null ? null : answer(text)
    } finally {
      signal.removeEventListener('abort', cancel)
      void this.close(rpc, side.id, reply.ended ? undefined : running).finally(() => {
        detach()
        this.deps.router.forget(side.id)
      })
    }
  }

  private async close(rpc: RpcConnection, forkId: string, running: string | undefined): Promise<void> {
    if (running !== undefined) await rpc.request('turn/interrupt', { threadId: forkId, turnId: running }).catch((err: unknown) => log.debug(`side fork ${forkId}: interrupt failed: ${errorText(err)}`))
    await rpc.request('thread/unsubscribe', { threadId: forkId }).catch((err: unknown) => log.debug(`side fork ${forkId}: unsubscribe failed: ${errorText(err)}`))
  }
}

type OpenSide = (tools: Record<string, JsonValue>) => Promise<Side>

async function forkOf(rpc: RpcConnection, agentSessionId: string): Promise<OpenSide> {
  const { thread } = await rpc.request('thread/read', { threadId: codexThreadId(agentSessionId), includeTurns: false })
  return async (tools) => {
    const { thread: fork } = await rpc.request('thread/fork', {
      threadId: thread.id,
      ephemeral: true,
      excludeTurns: true,
      ...(thread.model ? { model: thread.model } : {}),
      approvalPolicy: 'never',
      sandbox: 'read-only',
      config: { ...threadConfig(thread.cwd, []), ...tools }
    })
    return { id: fork.id, of: thread.id, effort: thread.reasoningEffort }
  }
}

function freshIn(rpc: RpcConnection, cwd: string): OpenSide {
  return async (tools) => {
    const { thread } = await rpc.request('thread/start', {
      cwd,
      ephemeral: true,
      approvalPolicy: 'never',
      sandbox: 'read-only',
      config: { ...threadConfig(cwd, []), ...tools }
    })
    return { id: thread.id, of: thread.id }
  }
}

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err))

function answer(text: string): AsideAnswer | null {
  const cleaned = cleanAside(text)
  return cleaned === null ? null : { text: cleaned, tokens: 0 }
}

class ForkReply implements ThreadListener {
  public ended = false
  public usage: TokenUsageBreakdown | undefined
  private settle: (text: string | null) => void = () => undefined
  public readonly done = new Promise<string | null>((resolve) => (this.settle = resolve))
  private readonly messages: Array<{ text: string; final: boolean }> = []
  private streamedItem: string | undefined

  public constructor(private readonly out: { onDelta(text: string): void; onLookup(lookup: AsideLookup): void }) {}

  public cancel(): void {
    this.settle(null)
  }

  public onNotification(n: ServerNotification): void {
    switch (n.method) {
      case 'item/agentMessage/delta':
        return this.stream(n.params.itemId, n.params.delta)
      case 'item/started':
        return this.look(n.params.item, 'reading')
      case 'item/completed':
        if (n.params.item.type === 'agentMessage') this.messages.push({ text: n.params.item.text, final: n.params.item.phase === 'final_answer' })
        return this.look(n.params.item, 'done')
      case 'thread/tokenUsage/updated':
        this.usage = n.params.tokenUsage.last
        return
      case 'turn/completed':
        this.ended = true
        return this.settle(n.params.turn.status === 'completed' ? this.text() : null)
    }
  }

  public onServerRequest(req: ServerRequest): Promise<ServerRequestReply> {
    return Promise.resolve(failClosedReply(req))
  }

  public onServerLost(): void {
    this.ended = true
    this.settle(null)
  }

  private stream(itemId: string, delta: string): void {
    if (!delta) return
    if (this.streamedItem !== undefined && this.streamedItem !== itemId) this.out.onDelta('\n\n')
    this.streamedItem = itemId
    this.out.onDelta(delta)
  }

  private look(item: ThreadItem, state: AsideLookup['state']): void {
    for (const lookup of lookupsOf(item, state)) this.out.onLookup(lookup)
  }

  private text(): string {
    const finals = this.messages.filter((m) => m.final)
    return (finals.length ? finals : this.messages).map((m) => m.text).join('\n\n')
  }
}
