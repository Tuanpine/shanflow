// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { trace } from './components/lib/trace'

const log = trace('app')

export const FS_PX_STEPS = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22] as const
export const FS_BASE_PX = 14

export const FS_STEPS = FS_PX_STEPS.map((px) => Math.round((px / FS_BASE_PX) * 100))

export const FS_DEFAULT_PCT = 107
const FS_DEFAULT_STEP = 4

export function fsPctForStep(step: number): number {
  return FS_STEPS[step - 1] ?? FS_DEFAULT_PCT
}

export function fsStepForPct(pct: number): number {
  const i = FS_STEPS.indexOf(pct)
  return i >= 0 ? i + 1 : FS_DEFAULT_STEP
}

export function fsPxForStep(step: number): number {
  return FS_PX_STEPS[step - 1] ?? FS_BASE_PX
}

export function fsPxForPct(pct: number): number {
  return fsPxForStep(fsStepForPct(pct))
}

export function applyDocZoom(pct: number): void {
  log('scale-applied', { pct })
  const root = document.documentElement.style
  for (const prop of ['zoom', '--doc-zoom'])
    if (pct === 100) root.removeProperty(prop)
    else root.setProperty(prop, String(pct / 100))
  window.dispatchEvent(new Event('resize'))
}

export function docZoom(): number {
  const z = parseFloat(document.documentElement.style.zoom)
  return z > 0 ? z : 1
}

export type LayoutRect = Omit<DOMRectReadOnly, 'toJSON'>

export function layoutRect(el: Element): LayoutRect {
  const r = el.getBoundingClientRect()
  const z = docZoom()
  const [left, top, width, height] = [r.left / z, r.top / z, r.width / z, r.height / z]
  return { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height }
}
