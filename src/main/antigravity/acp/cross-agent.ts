// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { agyThoughtLevel, agyWireModel } from '@shared/antigravity'
import type { HistoryItem, TaskEndStatus } from '@shared/protocol'
import { logger } from '../../platform/logger'
import type { CrossAgentOutcome, CrossAgentRunner, CrossAgentSink, CrossAgentSpec } from '../../ports'
import { AGY_CROSS_AGENT_FRAME } from '../../prompts/antigravity-cross-agent'
import { toolCard } from '../step-cards'
import type { AcpPayload } from './acp-step'
import { withCapabilities, type AgyProfile } from './agy-profile'
import { AcpOneShots, type OneShot, type OneShotDeps } from './one-shots'
import { outcomeFor, payloadOf } from './permissions'
import { promptBlocks } from './prompt'
import { ReadFence } from './read-fence'
import { endOf, failureOf } from './run-end'
import { openAcpSession, type OpenRequest } from './session-open'
import { toolRefOf } from './tool-map'
import type { AcpReverseRequest } from './wire/connection'
import type { PermissionOutcome, PermissionRequest, PromptResult, SessionUpdate } from './wire/types'

export interface AcpCrossAgentDeps extends OneShotDeps {
  profile: AgyProfile
  where: OpenRequest['where']
}

const log = logger('antigravity/acp-cross-agent')

export class AcpCrossAgents implements CrossAgentRunner {
  private readonly shots: AcpOneShots

  public constructor(private readonly deps: AcpCrossAgentDeps) {
    this.shots = new AcpOneShots(deps)
  }

  public get active(): boolean {
    return this.shots.active
  }

  public async runCrossAgent(spec: CrossAgentSpec, sink: CrossAgentSink): Promise<CrossAgentOutcome> {
    const run = new CrossRun(spec, sink, this.deps.profile.toolNames, this.deps.where.home)
    let shot: OneShot | undefined
    try {
      shot = this.shots.start(spec.cwd, spec.signal)
      const proc = await shot.ready
      if (spec.signal.aborted) return run.end('stopped')
      const { conn } = proc
      const profile = withCapabilities(this.deps.profile, conn.caps)
      conn.onUpdate((_, update) => run.update(update))
      conn.onRequest((req) => run.request(req))
      const settings = { model: agyWireModel(spec.model), thoughtLevel: agyThoughtLevel(spec.effort) }
      const { acpSessionId } = await openAcpSession(conn, profile, undefined, { cwd: spec.cwd, dirs: [], specs: [], where: this.deps.where, settings, mode: 'plan' })
      shot.opened(() => conn.notify('session/cancel', { sessionId: acpSessionId }))
      const { blocks } = promptBlocks({ text: spec.prompt, images: [], carry: AGY_CROSS_AGENT_FRAME, takesImages: false })
      return run.answered(await conn.request<PromptResult>('session/prompt', { sessionId: acpSessionId, prompt: blocks }, spec.signal))
    } catch (err) {
      if (spec.signal.aborted) return run.end('stopped')
      log.warn(`[${spec.parentSessionId.slice(0, 8)}] cross agent ${spec.taskId} failed: ${err instanceof Error ? err.message : String(err)}`)
      return run.end('failed', failureOf(err, true).message)
    } finally {
      shot?.close()
    }
  }

  public dispose(): Promise<void> {
    return this.shots.dispose()
  }
}

class CrossRun {
  private readonly calls = new Map<string, AcpPayload>()
  private readonly finished = new Set<string>()
  private readonly messages: string[] = []
  private readonly fence: ReadFence
  private readonly startedAt = Date.now()
  private pending = ''
  private tokens = 0
  private lastTool: string | undefined

  public constructor(
    private readonly spec: CrossAgentSpec,
    private readonly sink: CrossAgentSink,
    private readonly toolNames: AgyProfile['toolNames'],
    home: string
  ) {
    this.fence = new ReadFence([spec.cwd], toolNames, home)
  }

  public update(u: SessionUpdate): void {
    if (u.sessionUpdate === 'agent_message_chunk' && u.content.type === 'text') this.pending += u.content.text
    else if (u.sessionUpdate === 'tool_call' || u.sessionUpdate === 'tool_call_update') this.tool(u)
  }

  public request(req: AcpReverseRequest): Promise<unknown> {
    return Promise.resolve(req.method === 'session/request_permission' ? { outcome: this.permission(req.params) } : { action: 'cancel' })
  }

  public answered(result: PromptResult): CrossAgentOutcome {
    this.tokens = result.usage?.totalTokens ?? 0
    const ended = endOf(result.stopReason)
    if (ended.end === 'completed') return this.end('completed')
    return ended.end === 'interrupted' ? this.end('stopped') : this.end('failed', ended.copy.message)
  }

  public end(status: TaskEndStatus, failure?: string): CrossAgentOutcome {
    this.flush()
    const answer = this.messages.at(-1) ?? ''
    const text = status === 'failed' ? failure || answer || 'It ended without a reply.' : answer
    const history: HistoryItem[] = this.messages.length ? [{ kind: 'assistant', id: `${this.spec.taskId}-answer`, text: this.messages.join('\n\n') }] : []
    return { status, text, history, usage: this.usage() }
  }

  private tool(u: Extract<SessionUpdate, { sessionUpdate: 'tool_call' | 'tool_call_update' }>): void {
    if (u.sessionUpdate === 'tool_call') this.flush()
    const call = payloadOf(this.calls.get(u.toolCallId), u)
    this.calls.set(call.toolCallId, call)
    if ((call.status !== 'completed' && call.status !== 'failed') || this.finished.has(call.toolCallId)) return
    this.finished.add(call.toolCallId)
    this.lastTool = toolCard(call.toolCallId, toolRefOf(call, this.toolNames), call.title).tool
    this.sink.progress(this.usage(), this.lastTool)
  }

  private permission(req: PermissionRequest): PermissionOutcome {
    return outcomeFor(req.options, this.fence.allows(payloadOf(this.calls.get(req.toolCall.toolCallId), req.toolCall)) ? 'allow' : 'deny')
  }

  private flush(): void {
    const text = this.pending.trim()
    this.pending = ''
    if (!text) return
    this.messages.push(text)
    this.sink.emit({ type: 'subagent.text', sessionId: this.spec.parentSessionId, parentId: this.spec.taskId, text })
  }

  private usage(): CrossAgentOutcome['usage'] {
    return { totalTokens: this.tokens, toolUses: this.finished.size, durationMs: Date.now() - this.startedAt }
  }
}
