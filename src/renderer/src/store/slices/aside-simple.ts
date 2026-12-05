// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Slice } from './kit'
import { findAside, withSimple } from '../aside-model'
import { patchPanel, saveRecord } from '../aside-asks'

const STORAGE_KEY = 'aside-simple'

function readAsideSimple(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false
  }
}
function saveAsideSimple(on: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
  } catch {
  }
}

export interface AsideSimpleSlice {
  asideSimple: boolean
  toggleAsideSimple(sessionId: string): void
}

export const createAsideSimpleSlice: Slice<AsideSimpleSlice> = (set, get) => ({
  asideSimple: readAsideSimple(),

  toggleAsideSimple: (sessionId) => {
    const st = get().asides[sessionId]
    const shown = st?.page.at === 'aside' ? findAside(st, st.page.id) : undefined
    const on = !(shown ? !!shown.simple : get().asideSimple)
    saveAsideSimple(on)
    set({ asideSimple: on })
    if (!shown) return
    patchPanel(set, sessionId, (s) => ({ list: s.list.map((a) => (a.id === shown.id ? withSimple(a, on) : a)) }))
    saveRecord(get, sessionId, shown.id)
  }
})
