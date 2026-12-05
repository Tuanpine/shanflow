// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'

interface InboxRecord {
  total: number
  byPeer: Map<string, number>
}

export class InboxTracker {
  private readonly inbox = new Map<string, InboxRecord>()

  constructor(private readonly emit: (event: AgentEvent) => void) {}

  bump(id: string, fromId: string): void {
    let rec = this.inbox.get(id)
    if (!rec) {
      rec = { total: 0, byPeer: new Map() }
      this.inbox.set(id, rec)
    }
    rec.total += 1
    rec.byPeer.set(fromId, (rec.byPeer.get(fromId) ?? 0) + 1)
    this.emitInbox()
  }

  unbump(id: string, fromId: string): void {
    const rec = this.inbox.get(id)
    if (rec) {
      rec.total -= 1
      const n = (rec.byPeer.get(fromId) ?? 0) - 1
      if (n > 0) rec.byPeer.set(fromId, n)
      else rec.byPeer.delete(fromId)
      if (rec.total <= 0) this.inbox.delete(id)
    }
    this.emitInbox()
  }

  markRead(sessionId: string, peerId?: string): void {
    if (peerId) {
      const rec = this.inbox.get(sessionId)
      if (rec) {
        rec.total -= rec.byPeer.get(peerId) ?? 0
        rec.byPeer.delete(peerId)
        if (rec.total <= 0 || rec.byPeer.size === 0) this.inbox.delete(sessionId)
      }
    } else {
      this.inbox.delete(sessionId)
    }
    this.emitInbox()
  }

  drop(sessionId: string): void {
    this.inbox.delete(sessionId)
  }

  private emitInbox(): void {
    const counts: Record<string, number> = {}
    const peers: Record<string, Record<string, number>> = {}
    for (const [id, rec] of this.inbox) {
      counts[id] = rec.total
      peers[id] = Object.fromEntries(rec.byPeer)
    }
    this.emit({ type: 'inbox', counts, peers })
  }
}
