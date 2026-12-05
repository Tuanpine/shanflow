// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { chordMatches, fromDomEvent, letterOf, type KeyInput, type KeyPlatform } from '@shared/shortcuts/chord'
import { SHORTCUTS, chordsFor, type ShortcutDef } from '@shared/shortcuts/registry'
import { platform } from '../../lib/chords'

type Press = Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>

const rows = (ids: string[]): ShortcutDef[] => SHORTCUTS.filter((d) => ids.includes(d.id))
const ROUTER = SHORTCUTS.filter((d) => d.router)
const ALWAYS = rows(['terminalEsc', 'region.next', 'region.prev', 'workspace.prev', 'workspace.next'])
const MAC_KEEPS = rows(['terminalClear', 'terminalSelectAll', 'terminalLine', 'terminalCopy'])
const WIN_SHELL_CODES = new Set(['BracketLeft', 'Backslash', 'BracketRight'])

const matches = (defs: ShortcutDef[], k: KeyInput, p: KeyPlatform): boolean =>
  defs.some((d) => chordsFor(d, p).some((c) => chordMatches(c, k, p)))

function macTakes(k: KeyInput): boolean {
  if (k.meta) return !matches(MAC_KEEPS, k, 'mac')
  return k.ctrl && ROUTER.some((d) => d.mac.some((c) => c.ctrl && chordMatches(c, k, 'mac')))
}

function winTakes(k: KeyInput): boolean {
  if (!k.ctrl) return k.key === 'F10' && !k.shift && !k.alt && !k.meta
  if (k.alt || k.meta) return false
  const letter = letterOf(k)
  if (k.shift) return letter !== 'c' && letter !== 'v'
  if (letter === 't') return true
  if (/^[a-z]$/.test(letter) || WIN_SHELL_CODES.has(k.code)) return false
  return /^Digit[1-9]$/.test(k.code) || matches(ROUTER, k, 'win')
}

export function appTakes(e: Press): boolean {
  const p = platform()
  const k = fromDomEvent(e)
  if (matches(ALWAYS, k, p)) return true
  return p === 'mac' ? macTakes(k) : winTakes(k)
}
