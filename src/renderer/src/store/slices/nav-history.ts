// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { State } from '../types'
import type { Slice } from './kit'

export type NavPlace = { view: 'session'; id: string } | { view: 'new' | 'history' | 'schedules' | 'dashboard' }

const PAGES = new Set<string>(['new', 'history', 'schedules', 'dashboard'])
const CAP = 100
const LANDING_MS = 2000

export function placeOf(s: Pick<State, 'view' | 'activeId'>): NavPlace | null {
  if (s.view === 'session') return s.activeId ? { view: 'session', id: s.activeId } : null
  return PAGES.has(s.view) ? ({ view: s.view } as NavPlace) : null
}

const same = (a: NavPlace | undefined, b: NavPlace | undefined): boolean =>
  !!a && !!b && a.view === b.view && (a.view !== 'session' || a.id === (b as typeof a).id)

export function navTarget(s: Pick<State, 'navPlaces' | 'navAt' | 'sessions'>, dir: 1 | -1, sessionsOnly = false): number | undefined {
  const here = s.navPlaces[s.navAt]
  for (let i = s.navAt + dir; i >= 0 && i < s.navPlaces.length; i += dir) {
    const p = s.navPlaces[i]!
    if (same(p, here) || (p.view === 'session' ? !s.sessions.some((x) => x.id === p.id) : sessionsOnly)) continue
    return i
  }
  return undefined
}

export interface NavHistorySlice {
  navPlaces: NavPlace[]
  navAt: number
  navGoing: { to: NavPlace; at: number } | null

  notePlace(p: NavPlace): void
  stepNav(dir: 1 | -1, sessionsOnly?: boolean): NavPlace | undefined
}

export const createNavHistorySlice: Slice<NavHistorySlice> = (set, get) => ({
  navPlaces: [],
  navAt: -1,
  navGoing: null,

  notePlace: (p) => {
    const s = get()
    if (s.navGoing && Date.now() - s.navGoing.at < LANDING_MS) {
      if (same(p, s.navGoing.to)) set({ navGoing: null })
      return
    }
    if (same(p, s.navPlaces[s.navAt])) return
    const navPlaces = [...s.navPlaces.slice(0, s.navAt + 1), p].slice(-CAP)
    set({ navPlaces, navAt: navPlaces.length - 1, navGoing: null })
  },

  stepNav: (dir, sessionsOnly) => {
    const s = get()
    const i = navTarget(s, dir, sessionsOnly)
    if (i === undefined) return undefined
    const to = s.navPlaces[i]!
    set({ navAt: i, navGoing: { to, at: Date.now() } })
    return to
  }
})
