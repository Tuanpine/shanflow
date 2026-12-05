// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RemoteSyncStatus } from '@shared/protocol'
import { appendItem } from '../helpers'
import type { EventHandlers, Slice } from './kit'
import { requestSnap } from './thread-snap'

const api = window.api

export interface RemoteSyncSlice {
  remoteSync: Record<string, RemoteSyncStatus>
  startRemoteSync(sessionId: string): Promise<void>
  stopRemoteSync(sessionId: string): Promise<void>
  seedRemoteSync(sessionId: string): Promise<void>
}

export const createRemoteSyncSlice: Slice<RemoteSyncSlice> = (set, get) => ({
  remoteSync: {},
  startRemoteSync: async (sid) => {
    set((s) => ({ remoteSync: { ...s.remoteSync, [sid]: { state: 'connecting' } } }))
    const st = await api.startRemoteSync(sid).catch(() => undefined)
    if (st) set((s) => (s.remoteSync[sid]?.state === 'connecting' ? { remoteSync: { ...s.remoteSync, [sid]: st } } : {}))
  },
  stopRemoteSync: async (sid) => {
    set((s) => ({ remoteSync: { ...s.remoteSync, [sid]: { state: 'off' } } }))
    await api.stopRemoteSync(sid).catch(() => {})
  },
  seedRemoteSync: async (sid) => {
    if (get().remoteSync[sid]) return
    const st = await api.getRemoteSyncStatus(sid).catch(() => undefined)
    if (st && !get().remoteSync[sid]) set((s) => ({ remoteSync: { ...s.remoteSync, [sid]: st } }))
  }
})

export const remoteSyncEvents: EventHandlers<'sync.status' | 'sync.inbound'> = {
  'sync.status': (set, _get, e) =>
    set((s) => ({ remoteSync: { ...s.remoteSync, [e.sessionId]: e.status } })),
  'sync.inbound': (set, get, e) => {
    if (get().threads[e.sessionId] === undefined) return
    appendItem(set, e.sessionId, {
      id: e.clientMsgId,
      role: 'user',
      text: e.text,
      at: Date.now()
    })
    set((s) => requestSnap(s, e.sessionId))
  }
}
