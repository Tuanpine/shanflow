// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserBox, BrowserPage } from '@shared/protocol'
import { slotPoint, type Rect, type Size } from './hostLayout'

const EDGE_TOP = 8
const EDGE_SIDE = 10
const GAP = 8

export type FindBarPlace = { left: number } | { top: number } | null

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

export interface FindLayout {
  page: Pick<BrowserPage, 'viewport' | 'zoom'>
  slot: Size
  bar: Size
  appZoom: number
}

export function findBarPlace(match: BrowserBox | undefined, { page, slot, bar, appZoom }: FindLayout): FindBarPlace {
  if (!match) return null
  const css = appZoom * page.zoom
  const a = slotPoint({ x: match.x / css, y: match.y / css }, slot, page)
  const b = slotPoint({ x: (match.x + match.width) / css, y: (match.y + match.height) / css }, slot, page)
  const hit = { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y }
  const at = (x: number): Rect => ({ x, y: EDGE_TOP, width: bar.width, height: bar.height })
  if (!overlaps(hit, at(slot.width - EDGE_SIDE - bar.width))) return null
  if (!overlaps(hit, at(EDGE_SIDE))) return { left: EDGE_SIDE }
  return { top: b.y + GAP }
}
