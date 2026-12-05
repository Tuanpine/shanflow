// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PlanUsage } from '@shared/protocol'
import { appendItem } from '../helpers'
import type { EventHandlers, Slice } from './kit'
import { trace } from '../../components/lib/trace'

const evlog = trace('event')

export interface NoticeBanner {
  key: string
  text: string
  priority: 'high' | 'immediate'
}

export interface AccountSlice {
  authError: string | null
  noticeBanners: Record<string, NoticeBanner[]>
  planUsage: PlanUsage | undefined
  setPlanUsage(planUsage: PlanUsage): void
  dismissNotice(sessionId: string, key: string): void
}

export const createAccountSlice: Slice<AccountSlice> = (set) => ({
  authError: null,
  noticeBanners: {},
  planUsage: undefined,

  setPlanUsage: (planUsage) => set({ planUsage }),

  dismissNotice: (sessionId, key) =>
    set((s) => {
      const list = s.noticeBanners[sessionId]
      if (!list) return {}
      const next = list.filter((n) => n.key !== key)
      return { noticeBanners: { ...s.noticeBanners, [sessionId]: next } }
    })
})

export const accountEvents: EventHandlers<'rate.limit' | 'plan.usage' | 'auth.status' | 'app.notice'> = {
  'rate.limit': (_set, _get, e) => {
    evlog('rate.limit', { status: e.status, limitType: e.limitType })
  },

  'plan.usage': (set, _get, e) => set({ planUsage: e.usage }),

  'auth.status': (set, _get, e) => {
    evlog('auth.status', { authenticating: e.authenticating, hasError: !!e.error })
    set({ authError: e.error ?? null })
  },

  'app.notice': (set, _get, e) => {
    evlog('app.notice', { sid: e.sessionId, key: e.key, priority: e.priority })
    if (e.priority === 'low' || e.priority === 'medium') {
      appendItem(set, e.sessionId, {
        id: e.key,
        role: 'note',
        note: { id: e.key, kind: 'notification', text: e.text, priority: e.priority }
      })
      return
    }
    const banner: NoticeBanner = { key: e.key, text: e.text, priority: e.priority }
    set((s) => {
      const kept = (s.noticeBanners[e.sessionId] ?? []).filter((n) => n.key !== e.key)
      return { noticeBanners: { ...s.noticeBanners, [e.sessionId]: [...kept, banner] } }
    })
  }
}
