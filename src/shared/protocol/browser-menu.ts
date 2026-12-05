// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BaseEvent } from './domain'
import type { BrowserBox } from './browser-annotate'

export interface BrowserFindResult {
  active: number
  matches: number
  box?: BrowserBox
}

export type BrowserFindStep = 'new' | 'next' | 'prev'

export interface BrowserHistoryEntry {
  url: string
  title: string
  at: number
}

export interface BrowserDownload {
  id: string
  pageId: string
  name: string
  path: string
  site: string
  received: number
  total: number
  state: 'progress' | 'done' | 'failed'
  at: number
}

export interface BrowserMenuApi {
  browserFind(pageId: string, text: string, step: BrowserFindStep): Promise<BrowserFindResult>
  browserStopFind(pageId: string): Promise<void>
  browserPrint(pageId: string): Promise<void>
  browserHistory(pageId: string): Promise<BrowserHistoryEntry[]>
  browserForgetHistory(pageId: string, url: string): Promise<void>
  browserCancelDownload(id: string): Promise<void>
  browserShowDownload(id: string): Promise<void>
}

export type BrowserMenuEvent = BaseEvent & { type: 'browser.downloads'; downloads: BrowserDownload[] }
