// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Input, WebContents } from 'electron'

export function shellKeepsCtrlW(input: Pick<Input, 'type' | 'control' | 'meta' | 'alt' | 'shift' | 'key'>, platform: NodeJS.Platform = process.platform): boolean {
  return platform !== 'darwin' && input.type === 'keyDown' && input.control && !input.meta && !input.alt && !input.shift && input.key.toLowerCase() === 'w'
}

export function wireTerminalWindowKeys(wc: WebContents): void {
  wc.on('before-input-event', (_e, input) => wc.setIgnoreMenuShortcuts(shellKeepsCtrlW(input)))
}
