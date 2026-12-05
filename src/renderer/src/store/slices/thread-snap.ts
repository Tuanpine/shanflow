// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { State } from '../types'
import type { Slice } from './kit'

export interface ThreadSnapSlice {
  snapRequests: Record<string, number>
  rises: Record<string, { id: string; n: number } | undefined>
}

export const createThreadSnapSlice: Slice<ThreadSnapSlice> = () => ({ snapRequests: {}, rises: {} })

export const requestSnap = (s: State, sid: string): Pick<State, 'snapRequests'> => ({
  snapRequests: { ...s.snapRequests, [sid]: (s.snapRequests[sid] ?? 0) + 1 }
})

export const requestRise = (s: State, sid: string, id: string): Pick<State, 'rises'> => ({
  rises: { ...s.rises, [sid]: { id, n: (s.rises[sid]?.n ?? 0) + 1 } }
})
