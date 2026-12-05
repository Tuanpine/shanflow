// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, ChildReportRow } from '@shared/protocol'
import { queueSnapshot, type HeadPick, type OwnQueued, type QueuedMessage } from './queue-view'
import { reportFields, reportMessage, withRow } from './report-message'

export type { HeadPick, OwnQueued, QueuedMessage } from './queue-view'

type Row = { seq: number }

const bySeq = (rows: ReadonlyArray<Row>, seq: number): number => {
  const at = rows.findIndex((r) => r.seq > seq)
  return at < 0 ? rows.length : at
}

export class UnifiedQueue {
  private readonly queue = new Map<string, QueuedMessage[]>()
  private readonly ownQueue = new Map<string, OwnQueued[]>()
  private seq = 0
  private readonly paused = new Set<string>()

  constructor(
    private readonly emit: (event: AgentEvent) => void,
    private readonly stopped: (sessionId: string) => boolean = () => false
  ) {}

  isPaused(sessionId: string): boolean {
    return this.paused.has(sessionId)
  }

  public ownItem(sessionId: string, clientMsgId: string): OwnQueued | undefined {
    return this.ownQueue.get(sessionId)?.find((o) => o.clientMsgId === clientMsgId)
  }

  enqueueInbound(sessionId: string, msg: Omit<QueuedMessage, 'seq'>): void {
    this.insertBySeq(this.queue, sessionId, this.stamp(msg))
  }

  public stamp<T extends object>(row: T): T & Row {
    return { ...row, seq: this.seq++ }
  }

  public enqueueReport(sessionId: string, row: ChildReportRow, hops: number): void {
    const queued = this.queuedReport(sessionId)
    if (!queued) return this.enqueueInbound(sessionId, reportMessage([row], hops))
    Object.assign(queued, reportFields(withRow(queued.report, row)))
    queued.hopsSinceUser = Math.max(queued.hopsSinceUser, hops)
    this.emitState(sessionId)
  }

  public dropReportRows(sessionId: string, childId: string): void {
    const queued = this.queuedReport(sessionId)
    const rows = queued?.report.filter((r) => r.childId !== childId)
    if (!queued || !rows || rows.length === queued.report.length) return
    if (rows.length === 0) return this.removeInbound(sessionId, queued.sendId, () => undefined)
    Object.assign(queued, reportFields(rows))
    this.emitState(sessionId)
  }

  private queuedReport(sessionId: string): (QueuedMessage & { report: ChildReportRow[] }) | undefined {
    return this.queue.get(sessionId)?.find((m): m is QueuedMessage & { report: ChildReportRow[] } => !!m.report)
  }

  enqueueOwn(sessionId: string, item: Omit<OwnQueued, 'seq'>): void {
    this.insertBySeq(this.ownQueue, sessionId, this.stamp(item))
  }

  public restoreInbound(sessionId: string, msg: QueuedMessage): void {
    this.insertBySeq(this.queue, sessionId, msg)
  }

  public restoreOwn(sessionId: string, item: OwnQueued): void {
    this.insertBySeq(this.ownQueue, sessionId, item)
  }

  flushHead(sessionId: string, deliver: (picked: HeadPick) => void): void {
    if (this.paused.has(sessionId)) return
    const ownHead = this.ownQueue.get(sessionId)?.[0]
    const inboundHead = this.queue.get(sessionId)?.[0]
    if (ownHead && (!inboundHead || ownHead.seq < inboundHead.seq)) {
      this.takeWhere(this.ownQueue, sessionId, (o) => o === ownHead, (item) => deliver({ kind: 'own', item }))
    } else if (inboundHead) {
      this.takeWhere(this.queue, sessionId, (m) => m === inboundHead, (item) => deliver({ kind: 'inbound', item }))
    }
  }

  takeInbound(sessionId: string, sendId: string): QueuedMessage | undefined {
    return this.takeWhere(this.queue, sessionId, (m) => m.sendId === sendId)
  }

  removeInbound(sessionId: string, sendId: string, onRemoved: (msg: QueuedMessage) => void): void {
    this.takeWhere(this.queue, sessionId, (m) => m.sendId === sendId, onRemoved)
  }

  takeOwn(sessionId: string, clientMsgId: string, deliver: (item: OwnQueued) => void): void {
    this.takeWhere(this.ownQueue, sessionId, (o) => o.clientMsgId === clientMsgId, deliver)
  }

  removeOwn(sessionId: string, clientMsgId: string): void {
    this.takeWhere(this.ownQueue, sessionId, (o) => o.clientMsgId === clientMsgId)
  }

  retract(sendId: string, onRemoved: (targetId: string, msg: QueuedMessage) => void): string | undefined {
    const isSend = (m: QueuedMessage): boolean => m.sendId === sendId
    for (const targetId of this.queue.keys()) {
      if (this.takeWhere(this.queue, targetId, isSend, (msg) => onRemoved(targetId, msg))) return targetId
    }
    return undefined
  }

  setPaused(sessionId: string, paused: boolean, onResumed?: () => void): void {
    if (paused) this.paused.add(sessionId)
    else {
      this.paused.delete(sessionId)
      onResumed?.()
    }
    this.emitState(sessionId)
  }

  reorder(sessionId: string, orderedIds: string[]): void {
    const byId = new Map<string, Row>()
    for (const m of this.queue.get(sessionId) ?? []) byId.set(m.sendId, m)
    for (const o of this.ownQueue.get(sessionId) ?? []) byId.set(o.clientMsgId, o)
    if (byId.size === 0) return
    const listed = orderedIds.flatMap((id) => byId.get(id) ?? [])
    const rest = [...byId.values()].filter((row) => !listed.includes(row)).sort((a, b) => a.seq - b.seq)
    for (const row of [...listed, ...rest]) row.seq = this.seq++
    this.resortBySeq(sessionId)
    this.emitState(sessionId)
  }

  public refreshHold(sessionId: string): void {
    if (this.queue.has(sessionId) || this.ownQueue.has(sessionId)) this.emitState(sessionId)
  }

  public queuedSessionIds(): string[] {
    const ids = [...this.queue, ...this.ownQueue].flatMap(([id, list]) => (list.length > 0 ? [id] : []))
    return [...new Set(ids)]
  }

  pendingCount(): number {
    let n = 0
    for (const list of this.queue.values()) n += list.length
    for (const list of this.ownQueue.values()) n += list.length
    return n
  }

  dropSession(sessionId: string): void {
    this.queue.delete(sessionId)
    this.ownQueue.delete(sessionId)
    this.paused.delete(sessionId)
  }

  private insertBySeq<T extends Row>(lists: Map<string, T[]>, sessionId: string, row: T): void {
    const list = lists.get(sessionId) ?? []
    list.splice(bySeq(list, row.seq), 0, row)
    lists.set(sessionId, list)
    this.emitState(sessionId)
  }

  private takeWhere<T extends Row>(
    lists: Map<string, T[]>,
    sessionId: string,
    match: (row: T) => boolean,
    onTaken?: (row: T) => void
  ): T | undefined {
    const list = lists.get(sessionId)
    const index = list?.findIndex(match) ?? -1
    const [row] = list && index >= 0 ? list.splice(index, 1) : []
    if (!list || !row) return undefined
    if (list.length === 0) lists.delete(sessionId)
    onTaken?.(row)
    this.emitRemoval(sessionId)
    return row
  }

  private resortBySeq(sessionId: string): void {
    this.queue.get(sessionId)?.sort((a, b) => a.seq - b.seq)
    this.ownQueue.get(sessionId)?.sort((a, b) => a.seq - b.seq)
  }

  private emitRemoval(sessionId: string): void {
    if (!this.queue.get(sessionId)?.length && !this.ownQueue.get(sessionId)?.length) this.paused.delete(sessionId)
    this.emitState(sessionId)
  }

  private emitState(sessionId: string): void {
    const inbound = this.queue.get(sessionId) ?? []
    const own = this.ownQueue.get(sessionId) ?? []
    const paused = this.paused.has(sessionId)
    this.emit({
      type: 'queue.state',
      sessionId,
      items: queueSnapshot(inbound, own),
      paused,
      held: !paused && this.stopped(sessionId)
    })
  }
}
