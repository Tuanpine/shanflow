// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserAnnotateEvent } from './browser-annotate'
import type { BrowserMenuEvent } from './browser-menu'
import type { BaseEvent } from './domain'
import type { BrowserWindowRead, BrowserWindowTarget } from './browser-window'
import type { MenuCommandEvent } from './menu-command'

export const BROWSER_PAGE_LIMIT = 8
export const BROWSER_PAGE_TAG = 'browser-page:'

export type BrowserPageShows =
  | { kind: 'page' }
  | { kind: 'new' }
  | { kind: 'refused'; url: string }
  | { kind: 'unreachable'; url: string }

export type BrowserControl = 'none' | 'agent' | 'user'

export type BrowserViewportPreset = 'mobile' | 'tablet' | 'desktop'

export const BROWSER_VIEWPORTS: Readonly<Record<BrowserViewportPreset, { width: number; height: number }>> = {
  mobile: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 }
}

export interface BrowserViewport {
  width: number
  height?: number
  preset?: BrowserViewportPreset
}

export interface BrowserPage {
  id: string
  sessionId: string
  url: string
  title: string
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
  shows: BrowserPageShows
  control: BrowserControl
  viewport: BrowserViewport | null
  jar: number
  zoom: number
}

export type BrowserZoomStep = 'in' | 'out' | 'reset'

export type BrowserNavTarget = { url: string } | 'back' | 'forward' | 'reload' | 'hardReload' | 'stop'

export type BrowserOpenResult = { pageId: string } | { refused: 'limit' | 'no-session' }

export interface BrowserImage {
  jpeg: string
  width: number
  height: number
}

export interface BrowserSavedSite {
  host: string
  savedAt: number
  savedFrom?: string
}

export interface BrowserSessionPages {
  pages: BrowserPage[]
  front: string | null
}

export interface BrowserChord {
  code: string
  key: string
  shift: boolean
  alt: boolean
}

export interface BrowserApi {
  browserList(): Promise<BrowserPage[]>
  browserFocusWindow(sessionId: string, to: BrowserWindowTarget): Promise<void>
  browserWindowPages(sessionId: string): Promise<BrowserWindowRead | null>
  browserOpenPage(sessionId: string, address?: string): Promise<BrowserOpenResult>
  browserClosePage(pageId: string): Promise<void>
  browserNavigate(pageId: string, to: BrowserNavTarget): Promise<void>
  browserShown(pageId: string | null): Promise<void>
  browserGuestAttached(pageId: string, webContentsId: number): Promise<void>
  browserCursorArrived(seq: number): Promise<void>
  browserTakeOver(pageId: string): Promise<void>
  browserSetViewport(pageId: string, preset: BrowserViewportPreset | null): Promise<void>
  browserZoom(pageId: string, step: BrowserZoomStep): Promise<void>
  browserSnapshot(pageId: string): Promise<BrowserImage | null>
  browserSavedSites(projectId: string): Promise<BrowserSavedSite[]>
  browserForgetSite(projectId: string, host: string): Promise<BrowserSavedSite[]>
  browserSetKeepCookies(projectId: string, on: boolean): Promise<void>
  browserSetChrome(projectId: string, on: boolean): Promise<void>
  browserClearData(projectId: string): Promise<void>
}

export type BrowserEvent =
  | (BaseEvent & { type: 'browser.pages'; pages: BrowserPage[]; front: string | null })
  | (BaseEvent & { type: 'browser.cursor'; pageId: string; x: number; y: number; seq: number; press?: true })
  | (BaseEvent & { type: 'browser.reveal'; pageId: string; user?: true })
  | MenuCommandEvent
  | BrowserMenuEvent
  | BrowserAnnotateEvent
