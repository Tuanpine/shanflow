// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EventHandlers, Slice } from './kit'
import { trace } from '../../components/lib/trace'

const evlog = trace('event')

const MAX_NOTICES = 3

export interface TurnNotice {
  sessionId: string
  failed: boolean
  text: string
  at: number
}

export interface TurnNoticesSlice {
  turnNotices: TurnNotice[]
  dropTurnNotice(sessionId: string): void
  clearTurnNotices(): void
}

export const createTurnNoticesSlice: Slice<TurnNoticesSlice> = (set) => ({
  turnNotices: [],
  dropTurnNotice: (sessionId) => set((s) => ({ turnNotices: s.turnNotices.filter((n) => n.sessionId !== sessionId) })),
  clearTurnNotices: () => set({ turnNotices: [] })
})

export const turnNoticeEvents: EventHandlers<'turn.notice'> = {
  'turn.notice': (set, get, e) => {
    const inView = get().view === 'session' && get().activeId === e.sessionId
    evlog('turn.notice', { sid: e.sessionId, failed: e.failed, inView })
    if (inView) return
    const notice: TurnNotice = { sessionId: e.sessionId, failed: e.failed, text: e.text, at: Date.now() }
    set((s) => ({
      turnNotices: [notice, ...s.turnNotices.filter((n) => n.sessionId !== e.sessionId)].slice(0, MAX_NOTICES)
    }))
  }
}
