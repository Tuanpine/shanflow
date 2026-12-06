// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { docZoom, layoutRect } from '../../fontScale'

export type Edge = 'first' | 'last'

const px = (v: string): number => parseFloat(v) || 0

function caretRect(edge: Edge): { top: number; bottom: number } | null {
  const sel = window.getSelection()
  if (!sel?.rangeCount) return null
  const r = sel.getRangeAt(0).cloneRange()
  r.collapse(edge === 'first')
  const rect = typeof r.getClientRects === 'function' ? r.getClientRects()[0] : undefined
  if (!rect || rect.height <= 0) return null
  const z = docZoom()
  return { top: rect.top / z, bottom: rect.bottom / z }
}

export function caretOnEdge(el: HTMLElement, edge: Edge, hardLines: () => boolean): boolean {
  const caret = caretRect(edge)
  if (!caret) return hardLines()
  const box = layoutRect(el)
  const cs = getComputedStyle(el)
  const line = cs.lineHeight === 'normal' ? px(cs.fontSize) * 1.2 : px(cs.lineHeight)
  const mid = (caret.top + caret.bottom) / 2
  const top = box.top + px(cs.borderTopWidth) - el.scrollTop
  if (edge === 'first') return mid < top + px(cs.paddingTop) + line
  return mid > top + el.scrollHeight - px(cs.paddingBottom) - line
}
