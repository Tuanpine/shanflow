// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserWindow } from 'electron'
import type { WindowKind } from './app-menu'
import { appChordIn } from './secondary-keys'
import { popupAppMenu } from './popup-menu'
import { runInMainWindow } from '../windows/main-window'

export function forwardAppChords(win: BrowserWindow, kind: Exclude<WindowKind, 'main'>): void {
  win.webContents.on('before-input-event', (e, input) => {
    const id = appChordIn(kind, input)
    if (!id) return
    e.preventDefault()
    if (id === 'appMenu') popupAppMenu(undefined, win.webContents)
    else runInMainWindow(id)
  })
}
