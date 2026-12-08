// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RemoteSyncStatus } from '@shared/protocol'
import { historyToThreadItems } from '../../thread/history-items'
import { appendItem } from '../helpers'
import { isMachineRemote } from '../remote-status'
import type { EventHandlers, Slice, StoreGet, StoreSet } from './kit'
import { requestSnap } from './thread-snap'

const api = window.api
const CODEX_OFF: RemoteSyncStatus = { state: 'off', scope: 'machine' }

export interface RemoteSyncSlice {
  remoteSync: Record<string, RemoteSyncStatus>
  codexRemote: RemoteSyncStatus
  startRemoteSync(sessionId: string): Promise<void>
  stopRemoteSync(sessionId: string): Promise<void>
  seedRemoteSync(sessionId: string): Promise<void>
}

export const createRemoteSyncSlice: Slice<RemoteSyncSlice> = (set, get) => ({
  remoteSync: {},
  codexRemote: CODEX_OFF,
  startRemoteSync: async (sid) => {
    if (isMachineRemote(get(), sid)) return startCodex(set, sid)
    set((s) => ({ remoteSync: { ...s.remoteSync, [sid]: { state: 'connecting' } } }))
    const st = await api.startRemoteSync(sid).catch(() => undefined)
    if (st) set((s) => (s.remoteSync[sid]?.state === 'connecting' ? { remoteSync: { ...s.remoteSync, [sid]: st } } : {}))
  },
  stopRemoteSync: async (sid) => {
    if (isMachineRemote(get(), sid)) set({ codexRemote: CODEX_OFF })
    else set((s) => ({ remoteSync: { ...s.remoteSync, [sid]: { state: 'off' } } }))
    await api.stopRemoteSync(sid).catch(() => {})
  },
  seedRemoteSync: async (sid) => {
    if (isMachineRemote(get(), sid)) return seedCodex(set, get, sid)
    if (get().remoteSync[sid]) return
    const st = await api.getRemoteSyncStatus(sid).catch(() => undefined)
    if (st && !get().remoteSync[sid]) set((s) => ({ remoteSync: { ...s.remoteSync, [sid]: st } }))
  }
})

async function startCodex(set: StoreSet, sid: string): Promise<void> {
  const pending: RemoteSyncStatus = { state: 'connecting', scope: 'machine' }
  set({ codexRemote: pending })
  const st = await api.startRemoteSync(sid).catch(() => undefined)
  if (st) set((s) => (s.codexRemote === pending ? { codexRemote: st } : {}))
}

async function seedCodex(set: StoreSet, get: StoreGet, sid: string): Promise<void> {
  const before = get().codexRemote
  const st = await api.getRemoteSyncStatus(sid).catch(() => undefined)
  if (st) set((s) => (s.codexRemote === before ? { codexRemote: st } : {}))
}

export const remoteSyncEvents: EventHandlers<'sync.status' | 'sync.inbound' | 'sync.prompt' | 'codex.remote'> = {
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
  },
  'sync.prompt': (set, get, e) => {
    if (get().threads[e.sessionId] === undefined) return
    for (const item of historyToThreadItems([e.item], () => e.item.id ?? '')) appendItem(set, e.sessionId, item)
    set((s) => requestSnap(s, e.sessionId))
  },
  'codex.remote': (set, _get, e) => set({ codexRemote: e.status })
}
