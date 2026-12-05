// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserDownload, BrowserFindResult, BrowserNavTarget, BrowserZoomStep } from '@shared/protocol'
import type { GuestEvent } from './guest-events'
import type { TrafficRow } from './net/network-log'

export type GuestStep = 'back' | 'forward' | 'reload' | 'hardReload' | 'stop'

export interface GuestDriver {
  available(): boolean
  load(pageId: string, url: string): void
  go(pageId: string, step: GuestStep): void
  zoom(pageId: string, step: BrowserZoomStep): void
  release(pageId: string): void
  bind(pageId: string, webContentsId: number): void
  attached(pageId: string, timeoutMs: number): Promise<GuestHandle | undefined>
  serveDownloads(sink: DownloadSink): void
  cancelDownload(id: string): void
  showDownload(id: string): void
  watchSpace(sink: SpaceSink): void
  watchScroll(pageId: string, onInput: () => void): () => void
}

export interface SpaceSink {
  annotating(pageId: string): boolean
  spaceUp(pageId: string): void
}

export interface GuestDownload extends BrowserDownload {
  sessionId: string
}

export interface DownloadSink {
  started(download: GuestDownload): void
  changed(download: GuestDownload): void
  removed(id: string): void
}

export interface GuestFindOptions {
  forward: boolean
  findNext: boolean
}

export interface CdpChannel {
  attach(): void
  detach(): void
  attachedNow(): boolean
  send<T>(method: string, params?: object): Promise<T>
  onEvent(cb: (method: string, params: unknown) => void): () => void
}

export interface CaptureRect {
  x: number
  y: number
  width: number
  height: number
}

export interface CapturedImage {
  jpeg: string
  width: number
  height: number
}

export type NavOutcome = { ok: true } | { ok: false; reason: string }

export type GuestNav = { url: string } | 'back' | 'forward' | 'reload' | 'settle'

export type GuestModifier = 'shift' | 'control' | 'alt' | 'meta'

export interface GuestKeyEvent {
  type: 'keyDown' | 'char' | 'keyUp'
  keyCode: string
  modifiers: GuestModifier[]
}

export interface GuestHandle {
  readonly cdp: CdpChannel
  insertText(text: string): Promise<void>
  sendKey(event: GuestKeyEvent): void
  pasteText(): Promise<void>
  capture(rect?: CaptureRect, maxEdge?: number): Promise<CapturedImage | undefined>
  navigate(to: GuestNav): Promise<NavOutcome>
  historyUrl(step: 'back' | 'forward'): string | undefined
  traffic(): readonly TrafficRow[]
  setBackgroundThrottling(allowed: boolean): void
  visible(): boolean
  synthetic<T>(input: GuestInput, fn: () => Promise<T>): Promise<T>
  focusedOrigin(): string | undefined
  find(text: string, options: GuestFindOptions): Promise<BrowserFindResult>
  stopFind(): void
  print(): void
  inWorld(code: string): Promise<unknown>
}

export type GuestInput = 'mouse' | 'keys'

export interface GuestPage {
  sessionId: string
  root: string
  projectPath: string
}

export type GuestUnload = 'leave' | 'stay' | 'ask'

export interface GuestOwner {
  pageFacts(pageId: string): GuestPage | undefined
  guestEvent(pageId: string, ev: GuestEvent): void
  navigationAllowed(pageId: string, url: string): boolean
  unload(pageId: string): GuestUnload
  openFromPage(sessionId: string, url: string): void
  navigate(pageId: string, to: BrowserNavTarget): void
  menuCommand(pageId: string, id: string): void
  userInput(pageId: string): void
  zoom(pageId: string, step: BrowserZoomStep): void
}

export class NullGuestDriver implements GuestDriver {
  public available(): boolean {
    return false
  }

  public load(): void {}

  public go(): void {}

  public zoom(): void {}

  public release(): void {}

  public bind(): void {}

  public attached(): Promise<GuestHandle | undefined> {
    return Promise.resolve(undefined)
  }

  public serveDownloads(): void {}

  public cancelDownload(): void {}

  public showDownload(): void {}

  public watchSpace(): void {}

  public watchScroll(): () => void {
    return () => {}
  }
}
