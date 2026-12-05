// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ariaChord, formatChord, keyPlatform, type Chord, type KeyPlatform, type LayoutMap } from '@shared/shortcuts/chord'
import { chordsFor, shortcut } from '@shared/shortcuts/registry'

export function platform(): KeyPlatform {
  return keyPlatform((globalThis as { api?: { platform?: unknown } }).api?.platform as string | undefined)
}

let layout: LayoutMap | undefined
export function loadKeyboardLayout(): void {
  const kb = (navigator as { keyboard?: { getLayoutMap?: () => Promise<LayoutMap> } }).keyboard
  kb?.getLayoutMap?.()
    .then((m) => (layout = m))
    .catch(() => {})
}

export function keyText(c: Chord): string {
  return formatChord(c, platform(), layout)
}

export function chordLabel(id: string): string {
  const def = shortcut(id)
  if (!def) return ''
  const p = platform()
  const first = chordsFor(def, p)[0]
  if (first) return formatChord(first, p, layout)
  return def.gesture ? def.gesture[p] : ''
}

export function chordAria(id: string): string | undefined {
  const def = shortcut(id)
  if (!def) return undefined
  const p = platform()
  const all = [...new Set(chordsFor(def, p).map((c) => ariaChord(c, p)))]
  return all.length ? all.join(' ') : undefined
}

export function keyTip(id: string): { 'data-key'?: string; 'aria-keyshortcuts'?: string } {
  const label = chordLabel(id)
  const aria = chordAria(id)
  return { ...(label ? { 'data-key': label } : {}), ...(aria ? { 'aria-keyshortcuts': aria } : {}) }
}

export function fullWindowTip(what: string): string {
  return `Open ${what}`
}
