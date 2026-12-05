// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { create } from 'zustand'
import type { BrowserEvent, BrowserWindowPush } from '@shared/protocol'
import { browserAnnotateEvents, createBrowserAnnotateSlice } from '../../components/browser/state/annotate'
import { bindBrowserStore, type BrowserState } from '../../components/browser/state/bound'
import type { BrowserHandlers } from '../../components/browser/state/kit'
import { browserMenuEvents, createBrowserMenuSlice } from '../../components/browser/state/menu'
import { browserPagesEvents, createBrowserPagesSlice } from '../../components/browser/state/pages'

const api = window.api

export const useWindowBrowser = create<BrowserState>()((set, get) => ({
  ...createBrowserPagesSlice(set, get),
  ...createBrowserMenuSlice(set, get),
  ...createBrowserAnnotateSlice(set, get),
  sessions: [],
  projects: [],
  smartRuns: {},
  smartRunOutput: {},
  loadSmartRuns: async () => {},
  runSmartRun: () => {}
}))

const fresh = useWindowBrowser.getState()

bindBrowserStore(useWindowBrowser, {
  overlayAbove: () => false,
  stop: (sessionId) => void api.toMainWindow({ kind: 'stop-turn', sessionId }).catch(() => {}),
  projectSettings: (projectId) => void api.toMainWindow({ kind: 'open-settings', projectId, section: 'browserproj' }).catch(() => {})
})

type WindowEvent = Exclude<BrowserEvent['type'], 'menu.command'>

const handlers: BrowserHandlers<WindowEvent> = {
  ...browserPagesEvents,
  ...browserMenuEvents,
  ...browserAnnotateEvents,
  'browser.reveal': (_set, get, e) => {
    if (e.user) get().showBrowserPage(e.sessionId, e.pageId)
  }
}

let reading = ''

export async function hydrate(sessionId: string): Promise<void> {
  reading = sessionId
  useWindowBrowser.getState().disarmAnnotate()
  useWindowBrowser.setState(fresh, true)
  const read = await api.browserWindowPages(sessionId).catch(() => null)
  if (!read || reading !== sessionId) return
  const { session, pages, front, keepCookies, downloads } = read
  useWindowBrowser.setState({
    sessions: [session],
    projects: [{ id: session.projectId, ...(keepCookies ? {} : { browserKeepCookies: false as const }) }],
    browserPages: { [sessionId]: pages },
    browserFront: { [sessionId]: front },
    browserDownloads: { [sessionId]: downloads }
  })
}

export function applyPush(sessionId: string, push: BrowserWindowPush, chord: (code: string) => void): void {
  const { getState: get, setState: set } = useWindowBrowser
  if (push.kind === 'event') {
    const handle = handlers[push.event.type] as (s: typeof set, g: typeof get, e: BrowserEvent) => void
    return handle(set, get, push.event)
  }
  if (push.kind === 'chord') return chord(push.chord.code)
  if (push.kind === 'show') return get().showBrowserPage(sessionId, push.pageId)
  get().selectAddress(sessionId)
}

export async function handOff(sessionId: string): Promise<void> {
  const picked = useWindowBrowser.getState().pickMarks(sessionId)
  if (!picked) return
  const captures = await Promise.all(picked.captures)
  await api.toMainWindow({ kind: 'browser-marks', sessionId, marks: picked.marks, shots: picked.shots, captures }).catch(() => {})
}

export function handOffNow(sessionId: string): void {
  const picked = useWindowBrowser.getState().pickMarks(sessionId)
  if (!picked) return
  void api.toMainWindow({ kind: 'browser-marks', sessionId, marks: picked.marks, shots: picked.shots, captures: picked.taken }).catch(() => {})
}

useWindowBrowser.subscribe((s, prev) => {
  if (prev.browserAnnot && !s.browserAnnot) void handOff(prev.browserAnnot.sessionId)
})
