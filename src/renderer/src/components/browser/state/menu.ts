// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserDownload, BrowserFindResult, BrowserFindStep, BrowserHistoryEntry } from '@shared/protocol'
import type { BrowserHandlers, BrowserSlice } from './kit'

const api = window.api

export interface BrowserMenuSlice {
  browserDownloads: Record<string, BrowserDownload[]>
  browserDlDismissed: Record<string, true>
  browserFindOn: string | null

  openBrowserFind(pageId: string): void
  closeBrowserFind(): void
  findInBrowserPage(pageId: string, text: string, step: BrowserFindStep): Promise<BrowserFindResult>
  printBrowserPage(pageId: string): void
  loadBrowserHistory(pageId: string): Promise<BrowserHistoryEntry[]>
  forgetBrowserHistory(pageId: string, url: string): void
  cancelBrowserDownload(id: string): void
  showBrowserDownload(id: string): void
  dismissBrowserDownload(id: string): void
}

export const createBrowserMenuSlice: BrowserSlice<BrowserMenuSlice> = (set, get) => ({
  browserDownloads: {},
  browserDlDismissed: {},
  browserFindOn: null,

  openBrowserFind: (pageId) => {
    const was = get().browserFindOn
    if (was && was !== pageId) api.browserStopFind(was).catch(() => {})
    set({ browserFindOn: pageId })
  },
  closeBrowserFind: () => {
    const was = get().browserFindOn
    if (!was) return
    set({ browserFindOn: null })
    api.browserStopFind(was).catch(() => {})
  },
  findInBrowserPage: (pageId, text, step) => api.browserFind(pageId, text, step).catch(() => ({ active: 0, matches: 0 })),
  printBrowserPage: (pageId) => {
    api.browserPrint(pageId).catch(() => {})
  },
  loadBrowserHistory: (pageId) => api.browserHistory(pageId).catch(() => []),
  forgetBrowserHistory: (pageId, url) => {
    api.browserForgetHistory(pageId, url).catch(() => {})
  },
  cancelBrowserDownload: (id) => {
    api.browserCancelDownload(id).catch(() => {})
  },
  showBrowserDownload: (id) => {
    api.browserShowDownload(id).catch(() => {})
  },
  dismissBrowserDownload: (id) => {
    set((s) => ({ browserDlDismissed: { ...s.browserDlDismissed, [id]: true } }))
  }
})

export const browserMenuEvents: BrowserHandlers<'browser.downloads'> = {
  'browser.downloads': (set, _get, e) =>
    set((s) => ({ browserDownloads: { ...s.browserDownloads, [e.sessionId]: e.downloads } }))
}
