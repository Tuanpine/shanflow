// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EventHandlers, Slice } from './kit'

export interface SmartRunAgentSlice {
  smartRunCompose: { sessionId: string; text: string } | null
  smartRunJump: { runId: string; step: number; seq: number } | null
  jumpToRunStep(runId: string, step: number): void
  takeSmartRunCompose(): string | null
}

export const createSmartRunAgentSlice: Slice<SmartRunAgentSlice> = (set, get) => ({
  smartRunCompose: null,
  smartRunJump: null,
  jumpToRunStep: (runId, step) => set((s) => ({ smartRunJump: { runId, step, seq: (s.smartRunJump?.seq ?? 0) + 1 } })),
  takeSmartRunCompose: () => {
    const c = get().smartRunCompose
    if (!c) return null
    set({ smartRunCompose: null })
    return c.text
  }
})

export const smartrunAgentEvents: EventHandlers<'smartrun.compose'> = {
  'smartrun.compose': (set, _get, e) => {
    set((s) => {
      const sessionId = s.activeId
      if (!sessionId) return s
      const held = s.smartRunCompose?.sessionId === sessionId ? `${s.smartRunCompose.text}\n\n` : ''
      return { smartRunCompose: { sessionId, text: held + e.text } }
    })
  }
}
