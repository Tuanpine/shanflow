// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserBox, BrowserPage, BrowserScroll } from '@shared/protocol'
import { fitBox, slotPoint, type Rect, type Size } from '../hostLayout'
import type { Point } from '../cursorMotion'

export { pagePoint, pageScale } from '../hostLayout'

type Sized = Pick<BrowserPage, 'viewport' | 'zoom'>

export const DRAG_PX = 4
export const AREA_PX = 8
export const POINT_PX = 24
const CARD_W = 248
const CARD_H = 98
const GAP = 8

export interface PageView {
  cssW: number
  cssH: number
  zoom: number
  key: string
}

export function viewOf(page: Sized, slot: Size): PageView {
  const { box } = fitBox({ x: 0, y: 0, ...slot }, page.viewport, page.zoom)
  const key = page.viewport ? `${page.viewport.width}x${page.viewport.height ?? ''}` : 'fit'
  return { cssW: box.width / page.zoom, cssH: box.height / page.zoom, zoom: page.zoom, key }
}

export function docToSlot(box: BrowserBox, scroll: BrowserScroll, slot: Size, page: Sized): Rect {
  const at = slotPoint({ x: box.x - scroll.x, y: box.y - scroll.y }, slot, page)
  const end = slotPoint({ x: box.x - scroll.x + box.width, y: box.y - scroll.y + box.height }, slot, page)
  return { x: at.x, y: at.y, width: end.x - at.x, height: end.y - at.y }
}

export function toDoc(box: BrowserBox, scroll: BrowserScroll): BrowserBox {
  return { ...box, x: box.x + scroll.x, y: box.y + scroll.y }
}

export function spanBox(a: Point, b: Point): BrowserBox {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) }
}

export const isArea = (box: BrowserBox): boolean => box.width >= AREA_PX && box.height >= AREA_PX

export function pointBox(p: Point): BrowserBox {
  return { x: p.x - POINT_PX / 2, y: p.y - POINT_PX / 2, width: POINT_PX, height: POINT_PX }
}

export function cardPlace(mark: Rect, slot: Size): { left: number; top: number } {
  const below = mark.y + mark.height + GAP
  const top = below + CARD_H < slot.height - GAP ? below : Math.max(GAP, mark.y - CARD_H - GAP)
  return { left: Math.max(GAP, Math.min(mark.x, slot.width - CARD_W - GAP)), top }
}
