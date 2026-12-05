// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, UsageDimValue } from '@shared/protocol'
import type { SessionStore, UsageCounter } from '../ports'
import { compactionTrigger, engineDims, failureCategory } from './usage-dims'
import { ANALYTICS_POLICY } from './usage-policy'
import type { SignedIn } from './signed-in'

const OUTPUT = new Set<AgentEvent['type']>(['assistant.delta', 'thinking.delta', 'action.started'])
const ENDS = new Set<AgentEvent['type']>(['turn.completed', 'turn.error', 'turn.interrupted'])
const PAUSES_STALL = new Set<AgentEvent['type']>(['turn.started', 'api.retry', 'compaction.started'])

type FrameEvent = Extract<AgentEvent, { type: 'assistant.delta' | 'thinking.delta' | 'action.started' | 'turn.completed' | 'turn.error' | 'turn.interrupted' }>

const isFrame = (e: AgentEvent): e is FrameEvent => OUTPUT.has(e.type) || ENDS.has(e.type)

export class UsageEventTap {
  private readonly startedAt = new Map<string, number>()
  private readonly waitingSince = new Map<string, number>()
  private readonly slow = new Set<string>()

  public constructor(
    private readonly usage: UsageCounter,
    private readonly sessions: Pick<SessionStore, 'getSession'>,
    private readonly signedIn: SignedIn,
    private readonly now: () => number = Date.now
  ) {}

  public tap(e: AgentEvent): void {
    if (isFrame(e)) return this.frame(e)
    if (PAUSES_STALL.has(e.type) && 'sessionId' in e) this.waitingSince.delete(e.sessionId)
    if (e.type === 'turn.started') {
      this.startedAt.set(e.sessionId, this.now())
      this.waitingSince.set(e.sessionId, this.now())
      this.slow.delete(e.sessionId)
    }
    if (e.type === 'api.requesting' && !this.waitingSince.has(e.sessionId)) this.waitingSince.set(e.sessionId, this.now())
    if (e.type === 'compaction.ended' && e.result === 'success') {
      this.usage.count('compaction.ended', { trigger: compactionTrigger(e.initiator) })
    }
  }

  private frame(e: FrameEvent): void {
    const { sessionId, type } = e
    const now = this.now()
    const since = this.waitingSince.get(sessionId)
    this.waitingSince.delete(sessionId)
    if (e.type === 'turn.error') this.failed(sessionId, failureCategory(e))
    if (since !== undefined && now - since >= ANALYTICS_POLICY.stallMs && !this.slow.has(sessionId)) {
      this.slow.add(sessionId)
      this.usage.count('turn.slow', engineDims(this.sessions.getSession(sessionId)))
    }
    const started = this.startedAt.get(sessionId)
    this.startedAt.delete(sessionId)
    if (started !== undefined && OUTPUT.has(type)) {
      this.usage.sample('turn.start', now - started)
      const { engine } = engineDims(this.sessions.getSession(sessionId))
      if (engine) this.signedIn(engine)
    }
    if (ENDS.has(type)) this.slow.delete(sessionId)
  }

  private failed(sessionId: string, failure: UsageDimValue<'failure'>): void {
    this.usage.count('turn.failed', { ...engineDims(this.sessions.getSession(sessionId)), failure })
  }
}
