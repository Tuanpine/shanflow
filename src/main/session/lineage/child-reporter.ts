// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, ChildReportRow, HistoryPage, Session, SessionStatus, StoredNestRecord } from '@shared/protocol'
import { sessionEngine } from '@shared/codex'
import { startTitle } from '@shared/nesting'
import type { Ports } from '../../ports'
import type { RunStatusReader } from '../run-status'
import { outcomeWord } from '../../transcript'
import { logger } from '../../platform/logger'
import { capGist, reportGist, startedByUser } from './report-gist'
import type { TurnEnds, TurnFacts } from '../turn/turn-ends'
import type { TurnOutcomeTracker } from './turn-outcome-tracker'

const log = logger('child-reporter')

const SETTLED: ReadonlySet<SessionStatus> = new Set<SessionStatus>(['idle', 'stopped', 'error'])

interface Snapshot {
  endedAt: number
  facts: TurnFacts
}

export interface ChildReporterDeps {
  ports: Pick<Ports, 'sessionStore' | 'chatStore' | 'nestRecords'>
  status: Pick<RunStatusReader, 'warmHandle'>
  tracker: Pick<TurnOutcomeTracker, 'outcome'>
  ends: Pick<TurnEnds, 'take'>
  history: (sessionId: string) => Promise<HistoryPage>
  deliver: (parentId: string, row: ChildReportRow, quiet: boolean) => void
  emit: (event: AgentEvent) => void
}

export class ChildReporter {
  private readonly held = new Map<string, Snapshot>()
  private readonly lastWaits = new Map<string, number>()

  public constructor(private readonly deps: ChildReporterDeps) {}

  public onTurnEnded(childId: string, facts: TurnFacts, compact: boolean): void {
    if (compact || facts.empty || !this.parentOf(childId)) return
    this.held.delete(childId)
    const snapshot = { endedAt: Date.now(), facts }
    if (this.waits(childId)) this.held.set(childId, snapshot)
    else this.report(childId, snapshot)
  }

  public onStatus(childId: string, status: SessionStatus): void {
    if (this.held.has(childId) && SETTLED.has(status)) queueMicrotask(() => this.recheck(childId))
  }

  public onWarmth(): void {
    for (const [childId, snapshot] of this.held) {
      if (this.deps.status.warmHandle(childId)) continue
      this.dropSession(childId)
      this.report(childId, snapshot)
    }
  }

  public dropSession(sessionId: string): void {
    this.held.delete(sessionId)
    this.lastWaits.delete(sessionId)
  }

  private recheck(childId: string): void {
    if (!this.held.has(childId)) return
    if (!this.parentOf(childId)) return this.dropSession(childId)
    if (this.waits(childId)) return
    this.held.delete(childId)
    this.report(childId, { endedAt: Date.now(), facts: this.deps.ends.take(childId) })
  }

  private waits(childId: string): boolean {
    const count = this.deps.status.warmHandle(childId)?.backgroundTaskCount?.() ?? 0
    if (count === 0) {
      this.lastWaits.delete(childId)
      return false
    }
    if (this.lastWaits.get(childId) !== count) {
      this.lastWaits.set(childId, count)
      this.deps.emit({ type: 'nest.record', sessionId: childId, record: { kind: 'report-waits', at: Date.now(), count } })
    }
    return true
  }

  private report(childId: string, snapshot: Snapshot): void {
    this.deliver(childId, snapshot).catch((e: unknown) =>
      log.warn(`[${childId.slice(0, 8)}] report failed: ${e instanceof Error ? e.message : String(e)}`)
    )
  }

  private async deliver(childId: string, snapshot: Snapshot): Promise<void> {
    const child = this.deps.ports.sessionStore.getSession(childId)
    if (!child) return
    const { gist, byUser } = await this.read(childId, snapshot)
    const outcome = await this.deps.tracker.outcome(child, snapshot.facts)
    const parent = this.parentOf(childId)
    if (!parent) return
    const row: ChildReportRow = { childId: child.id, title: startTitle(child.title, 0), engine: sessionEngine(child), outcome, gist }
    this.record(child, parent, row, snapshot.endedAt)
    this.deps.deliver(parent.id, row, byUser)
  }

  private async read(childId: string, snapshot: Snapshot): Promise<{ gist: string; byUser: boolean }> {
    const fallback = snapshot.facts.error ?? ''
    try {
      const page = await this.deps.history(childId)
      return { gist: reportGist(page, snapshot.endedAt, fallback), byUser: startedByUser(page, snapshot.endedAt) }
    } catch {
      return { gist: capGist(fallback), byUser: false }
    }
  }

  private record(child: Session, parent: Session, row: ChildReportRow, at: number): void {
    this.deps.ports.chatStore.appendMessage(child.id, parent.id, {
      fromTitle: child.title,
      text: row.gist || '(no reply text)',
      title: `Reported back · ${outcomeWord(row.outcome)}`
    })
    const record: StoredNestRecord = { kind: 'reported', at, peerId: parent.id, peerTitle: parent.title }
    this.deps.ports.nestRecords?.append(child.id, record)
    this.deps.emit({ type: 'nest.record', sessionId: child.id, record })
  }

  private parentOf(childId: string): Session | undefined {
    const child = this.deps.ports.sessionStore.getSession(childId)
    if (!child?.parentId || child.archived) return undefined
    const parent = this.deps.ports.sessionStore.getSession(child.parentId)
    return parent && !parent.archived ? parent : undefined
  }
}
