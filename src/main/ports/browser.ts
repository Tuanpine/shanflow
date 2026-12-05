// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AgentEngine,
  BrowserChord,
  BrowserEvent,
  BrowserImage,
  BrowserNavTarget,
  BrowserOpenResult,
  BrowserPage,
  BrowserWindowPush,
  BrowserWindowRead,
  BrowserViewport,
  BrowserViewportPreset,
  BrowserZoomStep,
  SessionStatus
} from '@shared/protocol'
import type { AppToolImage } from './app-tool-host'
import type { BrowserAnnotator } from './browser-annotate'
import type { BrowserPageMenu } from './browser-menu'

export interface BrowserTurn {
  id: string
  signal: AbortSignal
}

export interface SiteAsk {
  tool: string
  host: string
  url: string
}

export type SiteAnswer = 'once' | 'turn' | 'session' | 'deny'

export type ScriptAnswer = 'once' | 'deny'

export interface ScriptAsk {
  host: string
  code: string
}

export type UploadAnswer = 'once' | 'deny'

export interface UploadAsk {
  host: string
  paths: readonly string[]
}

export interface BrowserToolContext {
  sessionId: string
  turnId: string
  engine: AgentEngine
  signal: AbortSignal
  bypass: boolean
  askSite(site: Omit<SiteAsk, 'tool'>, signal: AbortSignal): Promise<SiteAnswer>
  askScript(script: ScriptAsk, signal: AbortSignal): Promise<ScriptAnswer>
  askUpload(upload: UploadAsk, signal: AbortSignal): Promise<boolean>
}

export interface AgentPage {
  id: string
  title: string
  url: string
  outside?: string
}

export interface AgentPageSet {
  current: AgentPage | null
  others: AgentPage[]
}

export type Point = [number, number]
export type PointTarget = { ref: string } | { coordinate: Point }

export type ComputerAction =
  | {
      action: 'left_click' | 'right_click' | 'double_click' | 'triple_click' | 'hover'
      target: PointTarget
      modifiers: string[]
    }
  | { action: 'left_click_drag'; from: Point; to: Point }
  | { action: 'type'; text: string }
  | { action: 'key'; keys: string; repeat: number }
  | { action: 'scroll'; at: Point | undefined; direction: 'up' | 'down' | 'left' | 'right'; amount: number }
  | { action: 'scroll_to'; ref: string }
  | { action: 'wait'; seconds: number }
  | { action: 'screenshot' }
  | { action: 'zoom'; region: [number, number, number, number] }

export interface ActResult {
  text: string
  image?: AppToolImage
}

export interface ReadOptions {
  filter: 'interactive' | 'all'
  depth: number
  refId: string | undefined
  maxChars: number
}

export interface ConsoleQuery {
  onlyErrors: boolean
  pattern: string | undefined
  limit: number
}

export interface RequestQuery {
  urlPattern: string | undefined
  requestId: string | undefined
  limit: number
}

export interface BrowserAgent {
  pages(sessionId: string): AgentPageSet
  open(ctx: BrowserToolContext, url: string | undefined, how: { foreground: boolean; reuse: boolean }): Promise<AgentPage>
  select(ctx: BrowserToolContext, pageId: string): AgentPage
  close(ctx: BrowserToolContext, pageId: string): void
  navigate(ctx: BrowserToolContext, pageId: string | undefined, to: string): Promise<AgentPage>
  read(ctx: BrowserToolContext, pageId: string | undefined, opts: ReadOptions): Promise<string>
  find(ctx: BrowserToolContext, pageId: string | undefined, query: string): Promise<string>
  text(ctx: BrowserToolContext, pageId: string | undefined, maxChars: number): Promise<string>
  fill(ctx: BrowserToolContext, pageId: string | undefined, ref: string, value: string | boolean | number): Promise<string>
  upload(ctx: BrowserToolContext, pageId: string | undefined, ref: string, paths: readonly string[]): Promise<string>
  act(ctx: BrowserToolContext, pageId: string | undefined, action: ComputerAction): Promise<ActResult>
  console(ctx: BrowserToolContext, pageId: string | undefined, q: ConsoleQuery): Promise<string>
  requests(ctx: BrowserToolContext, pageId: string | undefined, q: RequestQuery): Promise<string>
  resize(ctx: BrowserToolContext, pageId: string | undefined, viewport: BrowserViewport | null): Promise<string>
  script(ctx: BrowserToolContext, pageId: string | undefined, code: string): Promise<string>
  notes(sessionId: string): string[]
}

export interface BrowserPort {
  subscribe(listener: (e: BrowserEvent) => void): () => void
  list(): BrowserPage[]
  openPage(sessionId: string, address: string | undefined): BrowserOpenResult
  closePage(pageId: string): void
  navigate(pageId: string, to: BrowserNavTarget): void
  setShown(pageId: string | null, host?: number): void
  guestAttached(pageId: string, webContentsId: number): void
  cursorArrived(seq: number): void
  takeOver(pageId: string): void
  setViewport(pageId: string, preset: BrowserViewportPreset | null): void
  zoom(pageId: string, step: BrowserZoomStep): void
  snapshot(pageId: string): Promise<BrowserImage | null>
  closeSession(sessionId: string): void
  onSessionStatus(sessionId: string, status: SessionStatus): void
  stopTurn(sessionId: string): void
  turnOf(sessionId: string): BrowserTurn | undefined
  setKeepCookies(projectPath: string, on: boolean): Promise<void>
  clearData(projectPath: string): Promise<void>
  readonly agent: BrowserAgent
  readonly menu: BrowserPageMenu
  readonly annotate: BrowserAnnotator
  readonly window: BrowserWindowSide
}

export interface BrowserWindowSide {
  bind(sessionId: string, send: (p: BrowserWindowPush) => void): void
  hydrate(sessionId: string): BrowserWindowRead | null
  unbind(): void
  chord(sessionId: string, chord: BrowserChord): boolean
  blocked(chord: BrowserChord): void
  refusal(sessionId: string): string | undefined
  takeBack(sessionId: string): void
}
