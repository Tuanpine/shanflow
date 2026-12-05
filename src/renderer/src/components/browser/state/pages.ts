// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserNavTarget, BrowserPage, BrowserViewportPreset, BrowserZoomStep } from '@shared/protocol'
import type { BrowserEventOf, BrowserHandlers, BrowserOwn, BrowserSlice } from './kit'

export { browserShownId } from './shown'

const api = window.api

export interface BrowserCursor {
  x: number
  y: number
  seq: number
  press: boolean
}

export interface BrowserPagesSlice {
  browserPages: Record<string, BrowserPage[]>
  browserFront: Record<string, string | null>
  browserOn: Record<string, string | null>
  browserListOff: boolean
  browserAddressSeq: number
  browserCursor: Record<string, BrowserCursor>

  showBrowserPage(sessionId: string, pageId: string | null): void
  toggleBrowserList(): void
  newBrowserPage(sessionId: string, address?: string): Promise<void>
  selectAddress(sessionId: string): void
  closeBrowserPage(pageId: string): void
  navigateBrowser(pageId: string, to: BrowserNavTarget): void
  takeOverBrowser(pageId: string): void
  setBrowserViewport(pageId: string, preset: BrowserViewportPreset | null): void
  zoomBrowser(pageId: string, step: BrowserZoomStep): void
  clearBrowserData(projectId: string): void
}

export const createBrowserPagesSlice: BrowserSlice<BrowserPagesSlice> = (set, get) => ({
  browserPages: {},
  browserFront: {},
  browserOn: {},
  browserListOff: false,
  browserAddressSeq: 0,
  browserCursor: {},

  showBrowserPage: (sessionId, pageId) => {
    set((s) => ({ browserOn: { ...s.browserOn, [sessionId]: pageId } }))
  },
  toggleBrowserList: () => set((s) => ({ browserListOff: !s.browserListOff })),
  newBrowserPage: async (sessionId, address) => {
    const opened = await api.browserOpenPage(sessionId, address).catch(() => null)
    if (!opened || !('pageId' in opened)) return
    set((s) => ({
      browserOn: { ...s.browserOn, [sessionId]: opened.pageId },
      ...(address === undefined ? { browserAddressSeq: s.browserAddressSeq + 1 } : {})
    }))
  },
  selectAddress: (sessionId) => {
    const s = get()
    const at = s.browserOn[sessionId] ?? s.browserFront[sessionId]
    if (!at) return void s.newBrowserPage(sessionId)
    set((st) => ({ browserOn: { ...st.browserOn, [sessionId]: at }, browserAddressSeq: st.browserAddressSeq + 1 }))
  },
  closeBrowserPage: (pageId) => {
    api.browserClosePage(pageId).catch(() => {})
  },
  navigateBrowser: (pageId, to) => {
    api.browserNavigate(pageId, to).catch(() => {})
  },
  takeOverBrowser: (pageId) => {
    api.browserTakeOver(pageId).catch(() => {})
  },
  setBrowserViewport: (pageId, preset) => {
    api.browserSetViewport(pageId, preset).catch(() => {})
  },
  zoomBrowser: (pageId, step) => {
    api.browserZoom(pageId, step).catch(() => {})
  },
  clearBrowserData: (projectId) => {
    api.browserClearData(projectId).catch(() => {})
  }
})

export const browserPagesEvents: BrowserHandlers<'browser.pages' | 'browser.cursor'> = {
  'browser.pages': (set, _get, e) => set((s) => applyPages(s, e)),
  'browser.cursor': (set, _get, e) =>
    set((s) => ({
      browserCursor: { ...s.browserCursor, [e.pageId]: { x: e.x, y: e.y, seq: e.seq, press: e.press === true } }
    }))
}

export function bySession(pages: BrowserPage[]): Record<string, BrowserPage[]> {
  const out: Record<string, BrowserPage[]> = {}
  for (const page of pages) (out[page.sessionId] ??= []).push(page)
  return out
}

function applyPages(s: BrowserOwn, e: BrowserEventOf<'browser.pages'>): Partial<BrowserOwn> {
  const { sessionId, pages, front } = e
  const on = s.browserOn[sessionId]
  const vanished = on != null && !pages.some((p) => p.id === on)
  return {
    browserPages: { ...s.browserPages, [sessionId]: pages },
    browserFront: { ...s.browserFront, [sessionId]: front },
    ...(vanished ? { browserOn: withoutKey(s.browserOn, sessionId) } : {})
  }
}

function withoutKey<T>(rec: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _gone, ...rest } = rec
  return rest
}
