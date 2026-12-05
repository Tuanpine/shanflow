// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'path'
import { app, BrowserWindow, screen, type Input, type Rectangle, type WebContents, type WebPreferences } from 'electron'
import { CHANNELS, type ToolPush, type ToolWindowTool } from '@shared/protocol'
import type { ToolWindowEnd, ToolWindowFrame, ToolWindowHandle, ToolWindowHost, ToolWindowOpenRequest } from '../ports'
import { getMainWindow } from './main-window'
import { blockReloadAccelerators, isDev, openLinksExternally, revealWindow, sharedWindowOptions } from './window-shared'

const MIN_WIDTH = 720
const MIN_HEIGHT = 440
const FIRST_OPEN_OFFSET = 48

const isHeadless = (): boolean => process.env.E2E_HEADLESS === '1'

const PRESS_AFTER_FOCUS_MS = 1000

class ElectronToolWindow implements ToolWindowHandle {
  public readonly id: number

  public constructor(private readonly win: BrowserWindow) {
    this.id = win.webContents.id
  }

  public raise(): void {
    if (this.win.isDestroyed()) return
    if (this.win.isMinimized()) this.win.restore()
    if (isHeadless()) return
    this.win.show()
    this.win.focus()
  }

  public close(): void {
    if (!this.win.isDestroyed()) this.win.close()
  }

  public push(push: ToolPush): void {
    if (this.win.isDestroyed() || this.win.webContents.isDestroyed()) return
    this.win.webContents.send(CHANNELS.toolPush, push)
  }
}

function intersects(a: Rectangle, b: Rectangle): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

function openingFrame(request: ToolWindowOpenRequest): Partial<Rectangle> {
  const saved = request.savedFrame
  if (saved && screen.getAllDisplays().some((d) => intersects(d.workArea, saved))) return saved
  const main = getMainWindow()
  if (!main || main.isDestroyed()) return { width: request.width, height: request.height }
  const from = main.getBounds()
  const area = screen.getDisplayMatching(from).workArea
  const width = Math.min(request.width, area.width)
  const height = Math.min(request.height, area.height)
  return {
    x: Math.min(from.x + FIRST_OPEN_OFFSET, area.x + area.width - width),
    y: Math.min(from.y + FIRST_OPEN_OFFSET, area.y + area.height - height),
    width,
    height
  }
}

export interface ElectronToolWindowOptions {
  webPreferences?: WebPreferences
  blockedKey?(input: Input): void
  wire?(wc: WebContents): void
}

export class ElectronToolWindowHost implements ToolWindowHost {
  private focusedId: number | null = null
  private lostToMainId: number | null = null
  private lostAt = 0

  public constructor(private readonly options: Partial<Record<ToolWindowTool, ElectronToolWindowOptions>> = {}) {
    app.on('browser-window-focus', (_e, win) => this.noteFocus(win))
  }

  public open(request: ToolWindowOpenRequest, end: ToolWindowEnd): ToolWindowHandle {
    const own = this.options[request.tool] ?? {}
    const shared = sharedWindowOptions()
    const win = new BrowserWindow({
      ...shared,
      ...openingFrame(request),
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
      webPreferences: { ...shared.webPreferences, ...own.webPreferences }
    })
    blockReloadAccelerators(win.webContents, own.blockedKey)
    own.wire?.(win.webContents)
    openLinksExternally(win.webContents)
    win.on('ready-to-show', () => revealWindow(win))
    let frame: ToolWindowFrame = win.getBounds()
    win.on('close', () => {
      frame = win.getBounds()
      end.closing()
    })
    win.on('closed', () => end.closed(frame))
    if (isDev) void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/${request.page}#${request.tool}`)
    else void win.loadFile(join(__dirname, `../renderer/${request.page}`), { hash: request.tool })
    return new ElectronToolWindow(win)
  }

  public lostFocusToMain(): number | null {
    return Date.now() - this.lostAt < PRESS_AFTER_FOCUS_MS ? this.lostToMainId : null
  }

  private noteFocus(win: BrowserWindow): void {
    const id = win.webContents.id
    if (win === getMainWindow() && this.focusedId !== null && this.focusedId !== id) {
      this.lostToMainId = this.focusedId
      this.lostAt = Date.now()
    }
    this.focusedId = id
  }
}
