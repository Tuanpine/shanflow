// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BrowserWindow, Menu, type WebContents } from 'electron'
import { TITLEBAR_HEIGHT } from '../windows/window-shared'

export function popupAppMenu(at: { x: number; y: number } | undefined, sender: WebContents | undefined): void {
  if (process.platform === 'darwin' || !sender) return
  const window = BrowserWindow.fromWebContents(sender)
  const menu = Menu.getApplicationMenu()
  if (!window || !menu) return
  menu.popup({ window, x: Math.round(at?.x ?? 0), y: Math.round(at?.y ?? TITLEBAR_HEIGHT) })
}
