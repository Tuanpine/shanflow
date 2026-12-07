// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const COPYING = 'copying-links'

const touchesNamedLink = (range: Range): boolean =>
  [...document.querySelectorAll('a.wlink.named')].some((a) => range.intersectsNode(a))

export function selectedText(sel: Selection): string {
  if (!sel.rangeCount || !touchesNamedLink(sel.getRangeAt(0))) return sel.toString()
  const root = document.documentElement
  root.classList.add(COPYING)
  const text = sel.toString()
  root.classList.remove(COPYING)
  return text
}

function onCopy(e: ClipboardEvent): void {
  const sel = document.getSelection()
  if (!sel?.rangeCount || sel.isCollapsed || !e.clipboardData || !touchesNamedLink(sel.getRangeAt(0))) return
  e.clipboardData.setData('text/plain', selectedText(sel))
  e.preventDefault()
}

export function bindWebLinkCopy(): void {
  document.addEventListener('copy', onCopy)
}
