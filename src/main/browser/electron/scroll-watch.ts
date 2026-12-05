// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InputEvent, WebContents } from 'electron'

const SCROLLING = new Set(['mouseWheel', 'keyDown', 'mouseUp'])

export function watchScrollInput(guest: WebContents, onInput: () => void): () => void {
  const input = (_e: unknown, ev: InputEvent): void => {
    if (SCROLLING.has(ev.type)) onInput()
  }
  const inPage = (_e: unknown, _url: string, isMainFrame: boolean): void => {
    if (isMainFrame) onInput()
  }
  guest.on('input-event', input)
  guest.on('did-navigate-in-page', inPage)
  return () => {
    if (guest.isDestroyed()) return
    guest.off('input-event', input)
    guest.off('did-navigate-in-page', inPage)
  }
}
