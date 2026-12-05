// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, Session } from '@shared/protocol'
import { sessionRoot } from '@shared/protocol'
import { NEW_SESSION_TITLE } from '@shared/session-title'
import type { Ports, TurnCompleteInfo, UnsendCandidate } from '../../ports'
import type { WarmParkManager } from '../warm/warm-park'
import { logger } from '../../platform/logger'

const ulog = logger('stop-unsend')

type StopUnsendPorts = Pick<Ports, 'sessionStore' | 'transcripts'>

export class StopUnsend {
  private readonly vouched = new Set<string>()

  public constructor(
    private readonly ports: StopUnsendPorts,
    private readonly warmPark: Pick<WarmParkManager, 'evict' | 'parkedRun'>,
    private readonly forgetTitle: (sessionId: string) => void,
    private readonly emit: (e: AgentEvent) => void
  ) {}

  public vouch(sessionId: string): void {
    this.vouched.add(sessionId)
  }

  public forgetSession(sessionId: string): void {
    this.vouched.delete(sessionId)
  }

  public settle(sessionId: string, info: TurnCompleteInfo): void {
    if (!this.vouched.delete(sessionId)) return
    const unsent = !!info.unsend && this.tryForget(sessionId, info.unsend)
    ulog.info(`[${sessionId.slice(0, 8)}] vouched Stop settled — ${unsent ? 'turn unsent' : 'kept'}`)
    this.emit({ type: 'turn.unsend', sessionId, turnId: info.turnId, unsent })
  }

  private tryForget(sessionId: string, candidate: UnsendCandidate): boolean {
    try {
      return this.forget(sessionId, candidate)
    } catch (err) {
      ulog.warn(`[${sessionId.slice(0, 8)}] unsend failed — keeping the stopped turn: ${String(err)}`)
      return false
    }
  }

  private forget(sessionId: string, candidate: UnsendCandidate): boolean {
    const session = this.ports.sessionStore.getSession(sessionId)
    if (!session) return false
    if ('undelivered' in candidate) {
      if (!this.hasTranscript(session)) this.resetTitle(session)
      this.save(session)
      return true
    }
    const agentSessionId = session.agentSessionId
    if (!agentSessionId || !this.warmPark.parkedRun(sessionId)) return false
    const root = sessionRoot(session)
    const plan = this.ports.transcripts.planRewind(root, agentSessionId, candidate.checkpointUuid)
    if (!plan) return false
    if ('fresh' in plan) {
      this.ports.sessionStore.retireAgentSessionId?.(sessionId)
      delete session.agentSessionId
      this.resetTitle(session)
    } else {
      this.ports.transcripts.recordRewindRoots(agentSessionId, plan.roots)
      if (this.ports.transcripts.resumeAtForRewind(root, agentSessionId) !== plan.resumeAt) return false
    }
    this.warmPark.evict(sessionId)
    this.save(session)
    return true
  }

  private hasTranscript(session: Session): boolean {
    return !!session.agentSessionId && this.ports.transcripts.transcriptExists(sessionRoot(session), session.agentSessionId)
  }

  private resetTitle(session: Session): void {
    this.forgetTitle(session.id)
    if (!session.customTitle) session.title = NEW_SESSION_TITLE
  }

  private save(session: Session): void {
    this.ports.sessionStore.upsertSession(session)
    this.emit({ type: 'sessions.refreshed' })
  }
}
