// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserZoomStep } from '@shared/protocol'
import { chordMatches, keyPlatform, type Chord } from '@shared/shortcuts/chord'
import { SHORTCUTS, chordsFor } from '@shared/shortcuts/registry'
import { accelHeld } from '../windows/accel'

export interface KeyInput {
  code: string
  key: string
  shift: boolean
  control: boolean
  alt: boolean
  meta: boolean
}

type MainRoute = 'reload' | 'hardReload' | 'back' | 'forward' | { zoom: BrowserZoomStep }

export type KeyRoute = 'page' | 'drop' | MainRoute | { command: string }

const IN_MAIN: Readonly<Record<string, MainRoute>> = {
  zoomIn: { zoom: 'in' },
  zoomOut: { zoom: 'out' },
  zoomReset: { zoom: 'reset' },
  browserReload: 'reload',
  browserHardReload: 'hardReload',
  browserBack: 'back',
  browserForward: 'forward'
}

const IN_PAGE: Readonly<Record<string, string>> = { newInPanel: 'browserNewPage' }

const FORCED = SHORTCUTS.filter((d) => d.forcedFromPage || d.id === 'pageEsc')

const EXTRA: ReadonlyArray<{ chord: Chord; route: KeyRoute }> = [
  { chord: { accel: true, shift: true, key: 'p' }, route: { command: 'palette' } },
  ...[6, 7, 8, 9].map((n) => ({ chord: { accel: true, code: `Digit${n}` }, route: 'drop' as const }))
]

const READING = /^(Arrow(Up|Down|Left|Right)|Page(Up|Down)|Home|End)$/
const MODIFIER_KEYS = /^(Shift|Control|Alt|Meta)(Left|Right)$/

export function isModifierKey(code: string): boolean {
  return MODIFIER_KEYS.test(code)
}

export function isReadingKey(input: KeyInput, platform: NodeJS.Platform): boolean {
  if (READING.test(input.code)) return true
  const copyOrAll = input.code === 'KeyC' || input.code === 'KeyA'
  return copyOrAll && accelHeld(input, platform) && !input.shift && !input.alt
}

const EDITING = /^Key[VXZY]$/

export function takesOver(input: KeyInput, platform: NodeJS.Platform): boolean {
  if (isModifierKey(input.code) || isReadingKey(input, platform)) return false
  return !accelHeld(input, platform) || EDITING.test(input.code)
}

export function routeKey(input: KeyInput, platform: NodeJS.Platform): KeyRoute {
  const p = keyPlatform(platform)
  const press = { key: input.key, code: input.code, meta: input.meta, ctrl: input.control, shift: input.shift, alt: input.alt }
  const row = FORCED.find((d) => chordsFor(d, p).some((c) => chordMatches(c, press, p)))
  if (row) return IN_MAIN[row.id] ?? { command: IN_PAGE[row.id] ?? row.id }
  return EXTRA.find((x) => chordMatches(x.chord, press, p))?.route ?? 'page'
}
