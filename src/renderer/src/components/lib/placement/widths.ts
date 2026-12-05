// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { FLOAT_STRIP_PX, PANEL_FLOOR_PX, THREAD_MIN_PX } from './mode'

export type WidthSlot = 'dock' | 'float' | 'list'

const KEY = 'placementWidths'

type Stored = Record<string, number>

function read(): Stored {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown
    return v && typeof v === 'object' ? (v as Stored) : {}
  } catch {
    return {}
  }
}

export const widthVar = (tool: string, slot: WidthSlot): string => `--w-${tool}-${slot}`

export const toolWidth = (tool: string, slot: WidthSlot, opening: string): string => `var(${widthVar(tool, slot)}, ${opening})`

const FLOAT_ROOM = '100% - var(--main-left, 0px) - var(--dock-track, 0px)'

export const floatWidth = (tool: string, opening: string): string =>
  `max(${PANEL_FLOOR_PX}px, min(${toolWidth(tool, 'float', `min(${opening}, calc(${FLOAT_ROOM} - ${THREAD_MIN_PX}px))`)}, calc(${FLOAT_ROOM} - ${FLOAT_STRIP_PX}px)))`

export interface ListRange {
  min: number
  max: number
  opening: number
}

export const listWidth = (tool: string, r: ListRange): string =>
  `clamp(${r.min}px, ${toolWidth(tool, 'list', `${r.opening}px`)}, ${r.max}px)`

export function storedWidth(tool: string, slot: WidthSlot): number | null {
  return read()[`${tool}.${slot}`] ?? null
}

export function setToolWidth(tool: string, slot: WidthSlot, px: number | null): void {
  const all = read()
  const key = `${tool}.${slot}`
  const root = document.documentElement.style
  if (px == null) {
    delete all[key]
    root.removeProperty(widthVar(tool, slot))
  } else {
    all[key] = Math.round(px)
    root.setProperty(widthVar(tool, slot), `${Math.round(px)}px`)
  }
  localStorage.setItem(KEY, JSON.stringify(all))
}

export function restoreToolWidths(): void {
  for (const [key, px] of Object.entries(read())) {
    const [tool, slot] = key.split('.') as [string, WidthSlot]
    document.documentElement.style.setProperty(widthVar(tool, slot), `${px}px`)
  }
}
