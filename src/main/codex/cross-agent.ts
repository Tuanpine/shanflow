// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { codexWireModel } from '@shared/codex'
import type { TaskEndStatus } from '@shared/protocol'
import { logger } from '../platform/logger'
import type { CrossAgentOutcome, CrossAgentRunner, CrossAgentSink, CrossAgentSpec } from '../ports'
import { ChildItems } from './child-items'
import { KEY_SEGMENT } from './mcp/config-write'
import { serverTables } from './mcp/status-map'
import { threadConfig, wireEffort } from './options'
import { historyFromTurns } from './replay'
import { failClosedReply } from './server-requests'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { ServerRequest } from './server/protocol/ServerRequest'
import type { ThreadItem } from './server/protocol/v2/ThreadItem'
import type { Turn } from './server/protocol/v2/Turn'
import type { RpcConnection, ServerRequestReply } from './server/rpc'
import type { ThreadListener, ThreadRouter } from './thread-router'

const log = logger('codex/cross-agent')

export interface CrossAgentDeps {
  rpc(): Promise<RpcConnection>
  router: Pick<ThreadRouter, 'attach' | 'forget'>
}

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err))

export class CodexCrossAgents implements CrossAgentRunner {
  public constructor(private readonly deps: CrossAgentDeps) {}

  public async runCrossAgent(spec: CrossAgentSpec, sink: CrossAgentSink): Promise<CrossAgentOutcome> {
    const run = new CrossThread(spec, sink)
    let threadId: string | undefined
    let turnId: string | undefined
    let rpc: RpcConnection | undefined
    const stop = (): void => run.settle('stopped')
    spec.signal.addEventListener('abort', stop, { once: true })
    let detach = (): void => undefined
    try {
      rpc = await this.deps.rpc()
      const model = codexWireModel(spec.model)
      const mcpOff = await userMcpOff(rpc, spec.cwd)
      const { thread } = await rpc.request('thread/start', {
        cwd: spec.cwd,
        ephemeral: true,
        approvalPolicy: 'never',
        sandbox: 'read-only',
        ...(model ? { model } : {}),
        config: { ...threadConfig(spec.cwd, []), ...mcpOff }
      })
      threadId = thread.id
      detach = this.deps.router.attach(thread.id, run)
      if (spec.signal.aborted) return run.outcome()
      const input = [{ type: 'text' as const, text: spec.prompt, text_elements: [] }]
      turnId = (await rpc.request('turn/start', { threadId: thread.id, input, effort: wireEffort(spec.effort), summary: 'auto' })).turn.id
      run.turnId = turnId
      await run.done
      return run.outcome()
    } catch (err) {
      if (!spec.signal.aborted) log.warn(`[${spec.parentSessionId.slice(0, 8)}] cross agent ${spec.taskId} failed: ${errorText(err)}`)
      run.settle(spec.signal.aborted ? 'stopped' : 'failed', errorText(err))
      return run.outcome()
    } finally {
      spec.signal.removeEventListener('abort', stop)
      if (rpc && threadId) void close(rpc, threadId, run.ended ? undefined : turnId).finally(() => {
        detach()
        this.deps.router.forget(threadId!)
      })
    }
  }
}

async function close(rpc: RpcConnection, threadId: string, running: string | undefined): Promise<void> {
  if (running !== undefined) await rpc.request('turn/interrupt', { threadId, turnId: running }).catch(() => undefined)
  await rpc.request('thread/unsubscribe', { threadId }).catch(() => undefined)
}

export async function userMcpOff(rpc: RpcConnection, cwd: string): Promise<Record<string, boolean>> {
  const { config } = await rpc.request('config/read', { cwd, includeLayers: false })
  const names = Object.keys(serverTables(config)).filter((n) => KEY_SEGMENT.test(n))
  return { ...Object.fromEntries(names.map((n) => [`mcp_servers.${n}.enabled`, false])), 'apps._default.enabled': false }
}

class CrossThread implements ThreadListener {
  public turnId = ''
  public ended = false
  private readonly items: ThreadItem[] = []
  private readonly steps: ChildItems
  private readonly startedAt = Date.now()
  private tokens = 0
  private status: TaskEndStatus | undefined
  private failure: string | undefined
  private resolve: () => void = () => undefined
  public readonly done = new Promise<void>((r) => (this.resolve = r))

  public constructor(
    private readonly spec: CrossAgentSpec,
    private readonly sink: CrossAgentSink
  ) {
    this.steps = new ChildItems({ sessionId: spec.parentSessionId, turnId: spec.taskId, cwd: spec.cwd, childThreadId: spec.taskId })
  }

  public onNotification(n: ServerNotification): void {
    for (const e of this.steps.accept(n, false)) this.sink.emit(e)
    if (n.method === 'item/completed') {
      this.items.push(n.params.item)
      this.progress()
    } else if (n.method === 'thread/tokenUsage/updated') {
      this.tokens = n.params.tokenUsage.last.totalTokens
      this.progress()
    } else if (n.method === 'turn/completed') {
      this.ended = true
      const { status, error } = n.params.turn
      this.settle(status === 'completed' ? 'completed' : status === 'interrupted' ? 'stopped' : 'failed', error?.message)
    }
  }

  public onServerRequest(req: ServerRequest): Promise<ServerRequestReply> {
    return Promise.resolve(failClosedReply(req))
  }

  public onServerLost(err: Error): void {
    this.settle('failed', err.message)
  }

  public settle(status: TaskEndStatus, failure?: string): void {
    if (this.status) return
    this.status = status
    this.failure = failure
    for (const e of this.steps.settle(status === 'completed' ? 'completed' : 'interrupted')) this.sink.emit(e)
    this.resolve()
  }

  public outcome(): CrossAgentOutcome {
    const status = this.status ?? 'failed'
    const answer = this.steps.lastAnswer() ?? ''
    const turn: Turn = { id: this.turnId, rootTurnId: null, items: this.items, itemsView: 'full', status: 'completed', error: null, startedAt: null, completedAt: null, durationMs: null }
    const history = this.items.length ? historyFromTurns([turn], { cwd: this.spec.cwd, partials: {}, child: true }) : []
    const text = status === 'failed' ? this.failure || answer || 'It ended without a reply.' : answer
    return { status, text, history, usage: this.usage() }
  }

  private progress(): void {
    this.sink.progress(this.usage(), this.steps.toolStats().lastToolName)
  }

  private usage() {
    return { totalTokens: this.tokens, toolUses: this.steps.toolStats().toolUses, durationMs: Date.now() - this.startedAt }
  }
}
