// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { patchPhase } from './run-phase'
import type { State, ThreadItem } from './types'

export const holdsAnchor = (it: ThreadItem): it is Extract<ThreadItem, { role: 'assistant' | 'notice' }> =>
  it.role === 'assistant' || it.role === 'notice'

export const API_LIVE_OFF = { retrying: undefined, apiWait: undefined }

export const clearApiLive = (s: State, sid: string): Partial<State> => patchPhase(s, sid, API_LIVE_OFF)
