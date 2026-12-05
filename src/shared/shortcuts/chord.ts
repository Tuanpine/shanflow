// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type KeyPlatform = 'mac' | 'win'

export interface Chord {
  key?: string
  code?: string
  accel?: boolean
  ctrl?: boolean
  shift?: boolean | 'any'
  alt?: boolean
}

export interface KeyInput {
  key: string
  code: string
  meta: boolean
  ctrl: boolean
  shift: boolean
  alt: boolean
}

export function fromDomEvent(e: {
  key: string
  code: string
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}): KeyInput {
  return { key: e.key, code: e.code, meta: e.metaKey, ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey }
}

export function keyPlatform(platform: string | undefined): KeyPlatform {
  return platform === undefined || platform === 'darwin' ? 'mac' : 'win'
}

export function letterOf(e: Pick<KeyInput, 'key' | 'code'>): string {
  const k = e.key.toLowerCase()
  if (/^[a-z]$/.test(k)) return k
  const m = /^Key([A-Z])$/.exec(e.code)
  return m ? m[1]!.toLowerCase() : k
}

function modifiersMatch(c: Chord, e: KeyInput, p: KeyPlatform): boolean {
  if (c.shift !== 'any' && e.shift !== !!c.shift) return false
  if (e.alt !== !!c.alt) return false
  if (p === 'mac') return e.meta === !!c.accel && e.ctrl === !!c.ctrl
  return !e.meta && e.ctrl === !!(c.accel || c.ctrl)
}

function keyMatches(c: Chord, e: KeyInput): boolean {
  if (c.code) return e.code === c.code
  const k = c.key!
  if (/^[a-z]$/.test(k)) return letterOf(e) === k
  return e.key === k
}

export function chordMatches(c: Chord, e: KeyInput, p: KeyPlatform): boolean {
  return modifiersMatch(c, e, p) && keyMatches(c, e)
}

const CODE_LABEL: Record<string, string> = {
  BracketLeft: '[',
  BracketRight: ']',
  Backquote: '`',
  Semicolon: ';',
  Slash: '/',
  Backslash: '\\',
  Comma: ',',
  Period: '.',
  Quote: "'",
  Minus: '−',
  Equal: '=',
  NumpadAdd: '+',
  NumpadSubtract: '−'
}

const MAC_NAMED: Record<string, string> = {
  Enter: '⏎',
  Backspace: '⌫',
  Delete: '⌦',
  Tab: '⇥',
  Escape: 'esc',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ' ': 'Space',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  '-': '−'
}

const WIN_NAMED: Record<string, string> = {
  Enter: 'Enter',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Tab: 'Tab',
  Escape: 'Esc',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  ' ': 'Space',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  '-': '−'
}

export type LayoutMap = Pick<Map<string, string>, 'get'>

export function keyLabel(c: Chord, p: KeyPlatform, layout?: LayoutMap): string {
  if (c.code) {
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(c.code)
    if (digit) return digit[1]!
    const printed = layout?.get(c.code)
    return printed ? printed.toUpperCase() : (CODE_LABEL[c.code] ?? c.code)
  }
  const k = c.key!
  if (/^[a-z]$/.test(k)) return k.toUpperCase()
  return (p === 'mac' ? MAC_NAMED : WIN_NAMED)[k] ?? k
}

export function formatChord(c: Chord, p: KeyPlatform, layout?: LayoutMap): string {
  const key = keyLabel(c, p, layout)
  const shift = c.shift === true
  if (p === 'mac') {
    return `${c.ctrl ? '⌃' : ''}${c.alt ? '⌥' : ''}${shift ? '⇧' : ''}${c.accel ? '⌘' : ''}${key}`
  }
  const mods = [c.accel || c.ctrl ? 'Ctrl' : '', c.alt ? 'Alt' : '', shift ? 'Shift' : ''].filter(Boolean)
  return [...mods, key].join('+')
}

const ARIA_NAMED: Record<string, string> = { ' ': 'Space', Escape: 'Escape', '+': 'Plus', NumpadAdd: 'Plus', NumpadSubtract: '-', Minus: '-' }

export function ariaChord(c: Chord, p: KeyPlatform): string {
  const mods = [
    c.accel && p === 'mac' ? 'Meta' : '',
    c.ctrl || (c.accel && p === 'win') ? 'Control' : '',
    c.alt ? 'Alt' : '',
    c.shift === true ? 'Shift' : ''
  ].filter(Boolean)
  const name = c.code ?? c.key!
  const key = ARIA_NAMED[name] ?? (c.code ? keyLabel(c, p) : /^[a-z]$/.test(name) ? name.toUpperCase() : name)
  return [...mods, key].join('+')
}

const ACCEL_KEY: Record<string, string> = { Escape: 'Esc', ' ': 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' }

export function toAccelerator(c: Chord, p: KeyPlatform): string {
  const key = c.code
    ? (/^(?:Digit|Numpad)(\d)$/.exec(c.code)?.[1] ?? CODE_LABEL[c.code] ?? c.code).replace('−', '-')
    : (ACCEL_KEY[c.key!] ?? (c.key!.length === 1 ? c.key!.toUpperCase() : c.key!))
  const mods = [
    c.accel ? (p === 'mac' ? 'Command' : 'Ctrl') : '',
    c.ctrl && !(c.accel && p === 'win') ? 'Ctrl' : '',
    c.alt ? 'Alt' : '',
    c.shift === true ? 'Shift' : ''
  ].filter(Boolean)
  return [...mods, key === '+' ? 'Plus' : key].join('+')
}
