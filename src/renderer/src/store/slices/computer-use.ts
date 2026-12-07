// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
import type { EventHandlers, Slice } from './kit'

export interface ComputerUseSlice {
  computerUser: { sessionId: string; engine: AgentEngine } | null
}

export const createComputerUseSlice: Slice<ComputerUseSlice> = () => ({ computerUser: null })

export const computerUseEvents: EventHandlers<'computer.using'> = {
  'computer.using': (set, get, e) => {
    if (e.using) set({ computerUser: { sessionId: e.sessionId, engine: e.engine } })
    else if (get().computerUser?.sessionId === e.sessionId) set({ computerUser: null })
  }
}
