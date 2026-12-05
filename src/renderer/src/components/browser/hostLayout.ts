// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage, BrowserViewport } from '@shared/protocol'
import type { Point } from './cursorMotion'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Size {
  width: number
  height: number
}

export interface PageFit {
  box: Rect
  scale: number
}

export interface PagePlace extends PageFit {
  slot: Rect
  shown: boolean
}

export type SizedPage = Pick<BrowserPage, 'id' | 'viewport' | 'zoom'>

const TITLEBAR = 38
const ADDRESS_ROWS = 79
const RAIL = 52
const MIN_SIDE = 1

export function dockedPageRect(view: Size): Rect {
  const width = Math.min(Math.max(420, view.width - 704), 640)
  const top = TITLEBAR + ADDRESS_ROWS
  return clampInto({ x: view.width - RAIL - width, y: top, width, height: view.height - top }, view)
}

export function fitBox(slot: Rect, viewport: BrowserViewport | null, zoom: number): PageFit {
  if (!viewport) return { box: slot, scale: 1 }
  const width = viewport.width * zoom
  const height = viewport.height === undefined ? slot.height / Math.min(1, slot.width / width) : viewport.height * zoom
  const scale = Math.min(1, slot.width / width, slot.height / height)
  const x = slot.x + (slot.width - width * scale) / 2
  return { box: { x, y: slot.y, width, height }, scale }
}

export function placePages(
  pages: readonly SizedPage[],
  slot: { pageId: string; rect: Rect } | null,
  last: ReadonlyMap<string, Rect>,
  view: Size
): Map<string, PagePlace> {
  const places = new Map<string, PagePlace>()
  for (const { id, viewport, zoom } of pages) {
    const shown = slot !== null && slot.pageId === id
    const rect = shown ? slot.rect : clampInto(last.get(id) ?? dockedPageRect(view), view)
    places.set(id, { slot: rect, ...fitBox(rect, viewport, zoom), shown })
  }
  return places
}

export function groundRect(places: ReadonlyMap<string, PagePlace>): Rect | null {
  for (const { slot, box, scale, shown } of places.values()) {
    if (!shown) continue
    const bare = box.width * scale < slot.width - 0.5 || box.height * scale < slot.height - 0.5
    return bare ? slot : null
  }
  return null
}

export function slotPoint(p: Point, slot: Size | null, page: Pick<BrowserPage, 'viewport' | 'zoom'>): Point {
  const z = page.zoom
  if (!slot) return { x: p.x * z, y: p.y * z }
  const { box, scale } = fitBox({ x: 0, y: 0, ...slot }, page.viewport, z)
  return { x: p.x * z * scale + box.x, y: p.y * z * scale + box.y }
}

export function pagePoint(p: Point, slot: Size, page: Pick<BrowserPage, 'viewport' | 'zoom'>): Point | null {
  const z = page.zoom
  const { box, scale } = fitBox({ x: 0, y: 0, ...slot }, page.viewport, z)
  const x = (p.x - box.x) / scale / z
  const y = (p.y - box.y) / scale / z
  const inside = x >= 0 && y >= 0 && x <= box.width / z && y <= box.height / z
  return inside ? { x, y } : null
}

export function pageScale(slot: Size, page: Pick<BrowserPage, 'viewport' | 'zoom'>): number {
  return fitBox({ x: 0, y: 0, ...slot }, page.viewport, page.zoom).scale * page.zoom
}

function clampInto(r: Rect, view: Size): Rect {
  const width = Math.max(MIN_SIDE, Math.min(r.width, view.width))
  const height = Math.max(MIN_SIDE, Math.min(r.height, view.height))
  return {
    x: Math.max(0, Math.min(r.x, view.width - width)),
    y: Math.max(0, Math.min(r.y, view.height - height)),
    width,
    height
  }
}
