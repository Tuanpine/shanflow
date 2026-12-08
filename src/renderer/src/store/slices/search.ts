// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session } from '@shared/protocol'
import type { View } from '../types'
import { trace } from '../../components/lib/trace'
import type { PlacementMode } from '../../components/lib/placement/mode'
import type { Slice } from './kit'
import { usage } from '../../usage'

const log = trace('store')

export type SearchPlacement = Extract<PlacementMode, 'popover' | 'float' | 'full'>

export interface SearchArrange {
  sort: 'date' | 'alphabet'
  group: 'project' | 'none'
}

export interface SearchSlice {
  archivedSessions: Session[]
  searchQuery: string
  searchProjectIds: string[]
  searchSessionId: string | null
  searchArrange: SearchArrange
  searchPlacement: SearchPlacement
  searchOverlay: 'popover' | 'float' | null
  searchReturn: { view: View; activeId: string | null } | null
  pendingOpenAt: { sessionId: string; anchor: number; ordinal: number; query: string } | null

  openSearch(): void
  setSearchQuery(q: string): void
  setSearchScope(projectIds: string[], sessionId: string | null): void
  setSearchArrange(a: SearchArrange): void
  setSearchPlacement(p: SearchPlacement): void
  closeSearchOverlay(): void
  openSearchHit(sessionId: string): Promise<void>
  openAtPassage(sessionId: string, anchor: number, ordinal: number): Promise<void>
  clearPendingOpenAt(): void
}

function storedPlacement(): SearchPlacement {
  const p = localStorage.getItem('searchPlacement')
  return p === 'popover' || p === 'float' ? p : 'full'
}

function returnFields(
  ret: { view: View; activeId: string | null } | null,
  sessions: Session[]
): { view: View; activeId: string | null } {
  if (ret?.view === 'session') {
    if (ret.activeId && sessions.some((s) => s.id === ret.activeId))
      return { view: 'session', activeId: ret.activeId }
    return { view: 'new', activeId: null }
  }
  return ret ? { view: ret.view, activeId: ret.activeId } : { view: 'new', activeId: null }
}

export const createSearchSlice: Slice<SearchSlice> = (set, get) => ({
  archivedSessions: [],
  searchQuery: '',
  searchProjectIds: [],
  searchSessionId: null,
  searchArrange: { sort: 'date', group: 'project' },
  searchPlacement: storedPlacement(),
  searchOverlay: null,
  searchReturn: null,
  pendingOpenAt: null,

  openSearch() {
    const s = get()
    log('openSearch', { placement: s.searchPlacement, view: s.view })
    if (s.view === 'history') return
    usage.count('panel.opened', { panel: 'search' })
    if (s.searchPlacement === 'full' || s.view === 'firstrun') {
      set({ searchReturn: { view: s.view, activeId: s.activeId } })
      s.openHistory()
    } else {
      set({ searchOverlay: s.searchPlacement === 'popover' ? 'popover' : 'float' })
    }
  },

  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSearchScope: (searchProjectIds, searchSessionId) =>
    set({ searchProjectIds, searchSessionId }),
  setSearchArrange: (searchArrange) => set({ searchArrange }),

  setSearchPlacement(p) {
    localStorage.setItem('searchPlacement', p)
    const s = get()
    log('searchPlacement', { placement: p })
    if (p === 'full') {
      if (s.searchOverlay) {
        set({ searchPlacement: p, searchOverlay: null, searchReturn: { view: s.view, activeId: s.activeId } })
        s.openHistory()
      } else set({ searchPlacement: p })
    } else if (s.view === 'history') {
      set({
        searchPlacement: p,
        searchOverlay: p,
        searchReturn: null,
        ...returnFields(s.searchReturn, s.sessions)
      })
    } else {
      set({ searchPlacement: p, searchOverlay: p })
    }
  },

  closeSearchOverlay: () => set({ searchOverlay: null }),

  async openSearchHit(sessionId) {
    const s = get()
    if (s.archivedSessions.some((x) => x.id === sessionId)) {
      log('unarchive-on-open', { sid: sessionId })
      await s.restoreSession(sessionId)
    }
    set({ searchOverlay: null })
    await get().openFromHistory(sessionId)
  },

  async openAtPassage(sessionId, anchor, ordinal) {
    log('openAtPassage', { sid: sessionId, anchor, ordinal })
    set({
      pendingOpenAt: { sessionId, anchor, ordinal, query: get().searchQuery.trim() }
    })
    await get().openSearchHit(sessionId)
  },

  clearPendingOpenAt: () => set({ pendingOpenAt: null })
})
