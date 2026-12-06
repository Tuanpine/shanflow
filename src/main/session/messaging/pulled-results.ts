// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ChildReportRow, StoredNestRecord, AgentEvent } from '@shared/protocol'
import type { Ports } from '../../ports'
import { sessionRef } from '../session-lookup'
import { TurnReplies } from './turn-replies'

type PulledPorts = Pick<Ports, 'sessionStore' | 'enginePolicy' | 'transcripts' | 'nestRecords'>

export class PulledResults {
  private readonly replies: TurnReplies

  public constructor(
    private readonly ports: PulledPorts,
    private readonly emit: (event: AgentEvent) => void
  ) {
    this.replies = new TurnReplies(ports)
  }

  public pushable(sessionId: string): boolean {
    const session = this.ports.sessionStore.getSession(sessionId)
    return !session || this.ports.enginePolicy?.pullsResults(sessionRef(session)) !== true
  }

  public display(parentId: string, row: ChildReportRow): void {
    const record: StoredNestRecord = { kind: 'report-in', at: Date.now(), row }
    this.ports.nestRecords?.append(parentId, record)
    this.emit({ type: 'nest.record', sessionId: parentId, record })
  }

  public nextReply(sessionId: string, signal?: AbortSignal): Promise<string | undefined> {
    return this.replies.next(sessionId, signal)
  }

  public onTurnEnded(sessionId: string, compact: boolean): void {
    if (!compact) this.replies.onTurnEnded(sessionId)
  }

  public dropSession(sessionId: string): void {
    this.replies.dropSession(sessionId)
  }
}
