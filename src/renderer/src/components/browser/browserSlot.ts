// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface BrowserSlot {
  pageId: string
  el: HTMLElement
}

let current: BrowserSlot | null = null
const listeners = new Set<() => void>()

export function registerBrowserSlot(pageId: string, el: HTMLElement): () => void {
  const mine: BrowserSlot = { pageId, el }
  current = mine
  notify()
  return () => {
    if (current !== mine) return
    current = null
    notify()
  }
}

export function browserSlot(): BrowserSlot | null {
  return current
}

export function subscribeBrowserSlot(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function notify(): void {
  for (const listener of listeners) listener()
}
