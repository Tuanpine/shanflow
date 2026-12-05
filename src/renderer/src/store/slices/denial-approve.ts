// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AutoDenialApproval } from '@shared/protocol'
import type { Slice, StoreSet } from './kit'
import type { ThreadItem } from '../thread-types'
import { mapThread } from '../helpers'
import { trace } from '../../components/lib/trace'

const api = window.api
const log = trace('thread')

export interface DenialApproveSlice {
  approveDenial(sessionId: string, denialId: string): Promise<void>
}

type DenialRow = Extract<ThreadItem, { role: 'denial' }>

const isDenial = (it: ThreadItem, denialId: string): it is DenialRow => it.role === 'denial' && it.denial.toolUseId === denialId

const markDenial = (set: StoreSet, sid: string, denialId: string, approval: DenialRow['approval']): void =>
  set((s) => ({ threads: mapThread(s.threads, sid, (it) => (isDenial(it, denialId) ? { ...it, approval } : it)) }))

async function requestApproval(sid: string, denialId: string): Promise<AutoDenialApproval> {
  try {
    return (await api.approveAutoDenial(sid, denialId)) ?? 'unavailable'
  } catch (err) {
    log.warn('approveAutoDenial failed', { sid, denialId, err: String(err) })
    return 'unavailable'
  }
}

export const createDenialApproveSlice: Slice<DenialApproveSlice> = (set, get) => ({
  approveDenial: async (sid, denialId) => {
    const row = get().threads[sid]?.find((it): it is DenialRow => isDenial(it, denialId))
    if (!row?.denial.approvable || row.approval !== undefined) return
    log('approve-denial', { sid, denialId })
    markDenial(set, sid, denialId, 'sending')
    markDenial(set, sid, denialId, await requestApproval(sid, denialId))
  }
})
