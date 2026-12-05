// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'path'
import {
  app,
  BrowserWindow,
  nativeTheme,
  shell,
  type BrowserWindowConstructorOptions,
  type Input,
  type TitleBarOverlayOptions,
  type WebContents
} from 'electron'
import { accelHeld, isQuitChord, letterOf } from './accel'
import { isAllowedExternalUrl, isSameAppDocument } from './web-containment'

export const isDev = !!process.env['ELECTRON_RENDERER_URL']

export const TITLEBAR_HEIGHT = 38

export function titleBarOverlay(dark: boolean): TitleBarOverlayOptions {
  const height = TITLEBAR_HEIGHT - 1
  return dark
    ? { color: '#1b222b', symbolColor: '#9ba7b4', height }
    : { color: '#f5f4f0', symbolColor: '#5b636d', height }
}

function titleBarOptions(): BrowserWindowConstructorOptions {
  if (process.platform === 'win32')
    return { titleBarStyle: 'hidden', titleBarOverlay: titleBarOverlay(nativeTheme.shouldUseDarkColors) }
  return { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 13 } }
}

export function followThemeOnTitleBars(): void {
  if (process.platform !== 'win32') return
  nativeTheme.on('updated', () => {
    const overlay = titleBarOverlay(nativeTheme.shouldUseDarkColors)
    for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.setTitleBarOverlay(overlay)
  })
}

export function sharedWindowOptions(): BrowserWindowConstructorOptions {
  return {
    show: false,
    ...titleBarOptions(),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1a1917' : '#f5f4f0',
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  }
}

export function keepAppWindowsUnzoomed(): void {
  app.on('web-contents-created', (_e, wc) => {
    if (wc.getType() === 'window') wc.on('did-navigate', () => wc.setZoomFactor(1))
  })
}

export function blockReloadAccelerators(wc: WebContents, onBlocked?: (input: Input) => void): void {
  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown' || !accelHeld(input) || letterOf(input) !== 'r') return
    e.preventDefault()
    onBlocked?.(input)
  })
}

export function quitOnCtrlQ(wc: WebContents): void {
  wc.on('before-input-event', (e, input) => {
    if (!isQuitChord(input)) return
    e.preventDefault()
    app.quit()
  })
}

export function containNavigation(wc: WebContents): void {
  wc.on('will-navigate', (e, url) => {
    if (!isSameAppDocument(wc.getURL(), url)) e.preventDefault()
  })
}

export function openLinksExternally(wc: WebContents): void {
  containNavigation(wc)
  wc.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
}

export function revealWindow(win: BrowserWindow): boolean {
  if (process.env.E2E_HEADLESS === '1') {
    win.setOpacity(0)
    win.setIgnoreMouseEvents(true)
    win.showInactive()
    return true
  }
  win.show()
  return false
}
