// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const WATCH_MS = 50

export function guardAppFocus(agentPressed: (pageId: string) => boolean): () => void {
  const settle = (from: EventTarget | null): void => {
    setTimeout(() => {
      const view = document.activeElement
      if (!isWebview(view) || !agentPressed(view.dataset['page'] ?? '')) return
      if (from instanceof HTMLElement && from !== view && from.isConnected) from.focus({ preventScroll: true })
      else view.blur()
    })
  }
  const lost = (e: FocusEvent): void => settle(e.target)
  const blurred = (): void => settle(null)
  document.addEventListener('focusout', lost, true)
  window.addEventListener('blur', blurred)
  return () => {
    document.removeEventListener('focusout', lost, true)
    window.removeEventListener('blur', blurred)
  }
}

export function keepUsersPage(pageId: string, agentPressed: (pageId: string) => boolean, ms: number): () => void {
  const from = document.activeElement
  if (!isWebview(from) || from.dataset['page'] === pageId) return () => {}
  const until = Date.now() + ms
  const timer = setInterval(() => {
    const now = document.activeElement
    if (now === from && Date.now() < until) return
    clearInterval(timer)
    if (isWebview(now) && now.dataset['page'] === pageId && agentPressed(pageId) && from.isConnected) from.focus({ preventScroll: true })
  }, WATCH_MS)
  return () => clearInterval(timer)
}

function isWebview(el: Element | null): el is HTMLElement {
  return el instanceof HTMLElement && el.tagName === 'WEBVIEW'
}
