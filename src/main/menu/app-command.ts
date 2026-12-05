// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserWindow } from 'electron'

export const APP_COMMANDS: Readonly<Record<string, string>> = {
  'browser-backward': 'browserBack',
  'browser-forward': 'browserForward'
}

export function routeAppCommands(win: BrowserWindow, run: (id: string) => void): void {
  win.on('app-command', (e, cmd) => {
    const id = APP_COMMANDS[cmd]
    if (!id) return
    e.preventDefault()
    run(id)
  })
}
