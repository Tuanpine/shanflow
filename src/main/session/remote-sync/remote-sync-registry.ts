// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RemoteSyncReason, RemoteSyncState, RemoteSyncView } from '@shared/protocol'

export interface RemoteSyncEntry {
  state: RemoteSyncState
  reason?: RemoteSyncReason
  cseId?: string
  url?: string
  view?: RemoteSyncView
  lostLink?: boolean
  sequenceNum?: number
  epoch?: number
  bridgeState?: 'running' | 'idle' | 'requires_action'
  refreshTimer?: NodeJS.Timeout
  jwtExpiresAt?: number
  refreshing?: boolean
  refreshedAt?: number
  pendingCancels?: string[]
}

const SUPERSEDE_GRACE_MS = 5_000

export function selfSuperseded(entry: RemoteSyncEntry): boolean {
  if (entry.refreshing === true) return true
  return entry.refreshedAt !== undefined && Date.now() - entry.refreshedAt < SUPERSEDE_GRACE_MS
}

export class RemoteSyncRegistry {
  private readonly entries = new Map<string, RemoteSyncEntry>()

  public get(sessionId: string): RemoteSyncEntry | undefined {
    return this.entries.get(sessionId)
  }

  public set(sessionId: string, entry: RemoteSyncEntry): void {
    this.entries.set(sessionId, entry)
  }

  public update(sessionId: string, patch: Partial<RemoteSyncEntry>): void {
    const entry = this.entries.get(sessionId)
    if (entry) this.entries.set(sessionId, { ...entry, ...patch })
  }

  public sessionIds(): string[] {
    return [...this.entries.keys()]
  }

  public drop(sessionId: string): RemoteSyncEntry | undefined {
    const entry = this.entries.get(sessionId)
    this.entries.delete(sessionId)
    return entry
  }
}
