// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { DEFAULT_SETTINGS, FONT_SIZE_KEYS, type AppSettings, type FontSizeKey } from '@shared/protocol'
import { trace } from './components/lib/trace'

const log = trace('app')

export const FS_STEPS = [86, 93, 100, 107, 114, 121, 129, 136, 143, 150, 157]

export const FS_DEFAULT_PCT = DEFAULT_SETTINGS.appFontScale
const FS_DEFAULT_STEP = FS_STEPS.indexOf(FS_DEFAULT_PCT) + 1

export function fsPctForStep(step: number): number {
  return FS_STEPS[step - 1] ?? FS_DEFAULT_PCT
}

export function fsStepForPct(pct: number): number {
  const i = FS_STEPS.indexOf(pct)
  return i >= 0 ? i + 1 : FS_DEFAULT_STEP
}

export function stepZoom(pct: number, dir: 1 | -1 | 0): number {
  const i = FS_STEPS.indexOf(pct)
  if (dir === 0 || i < 0) return FS_DEFAULT_PCT
  return FS_STEPS[Math.max(0, Math.min(i + dir, FS_STEPS.length - 1))] ?? FS_DEFAULT_PCT
}

export function applyDocZoom(pct: number): void {
  log('scale-applied', { pct })
  const root = document.documentElement.style
  for (const prop of ['zoom', '--doc-zoom'])
    if (pct === 100) root.removeProperty(prop)
    else root.setProperty(prop, String(pct / 100))
  window.dispatchEvent(new Event('resize'))
}

const FAMILY: Record<FontSizeKey, readonly [prop: string, base: number]> = {
  uiFontSize: ['--ui-k', 14],
  contentFontSize: ['--content-k', 13],
  codeFontSize: ['--code-k', 12]
}

export function applyFontSizes(s: Pick<AppSettings, FontSizeKey>): void {
  log('font-sizes-applied', { ui: s.uiFontSize, content: s.contentFontSize, code: s.codeFontSize })
  const root = document.documentElement.style
  for (const key of FONT_SIZE_KEYS) {
    const [prop, base] = FAMILY[key]
    const k = s[key] / base
    if (k === 1) root.removeProperty(prop)
    else root.setProperty(prop, String(k))
  }
  window.dispatchEvent(new Event('resize'))
}

export function codeFontPx(): number {
  const k = parseFloat(document.documentElement.style.getPropertyValue('--code-k'))
  return FAMILY.codeFontSize[1] * (k > 0 ? k : 1)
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
