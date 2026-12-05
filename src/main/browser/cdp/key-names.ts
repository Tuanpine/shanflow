// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { GuestKeyEvent, GuestModifier } from '../guest-driver'

export interface KeyStroke {
  key: string
  code: string
  text: string | undefined
  modifiers: number
  command: string | undefined
}

type KeyDef = readonly [key: string, code: string, text?: string]

const ALT = 1
const CTRL = 2
const META = 4
const SHIFT = 8
const MODIFIERS: ReadonlyArray<readonly [number, GuestModifier]> = [
  [SHIFT, 'shift'],
  [CTRL, 'control'],
  [ALT, 'alt'],
  [META, 'meta']
]

const NAMED: Readonly<Record<string, KeyDef>> = {
  enter: ['Enter', 'Enter', '\r'],
  return: ['Enter', 'Enter', '\r'],
  tab: ['Tab', 'Tab'],
  escape: ['Escape', 'Escape'],
  esc: ['Escape', 'Escape'],
  backspace: ['Backspace', 'Backspace'],
  delete: ['Delete', 'Delete'],
  del: ['Delete', 'Delete'],
  insert: ['Insert', 'Insert'],
  space: ['Space', 'Space', ' '],
  arrowup: ['Up', 'ArrowUp'],
  up: ['Up', 'ArrowUp'],
  arrowdown: ['Down', 'ArrowDown'],
  down: ['Down', 'ArrowDown'],
  arrowleft: ['Left', 'ArrowLeft'],
  left: ['Left', 'ArrowLeft'],
  arrowright: ['Right', 'ArrowRight'],
  right: ['Right', 'ArrowRight'],
  home: ['Home', 'Home'],
  end: ['End', 'End'],
  pageup: ['PageUp', 'PageUp'],
  pagedown: ['PageDown', 'PageDown']
}

const MAC_COMMANDS: Readonly<Record<string, string>> = { a: 'selectAll', c: 'copy', v: 'paste', x: 'cut', z: 'undo' }
const CLIPBOARD_LETTERS = new Set(['KeyC', 'KeyX', 'KeyV'])

export function parseKeys(keys: string, platform: NodeJS.Platform): KeyStroke[] | string {
  const strokes: KeyStroke[] = []
  for (const combo of keys.trim().split(/\s+/).filter(Boolean)) {
    const stroke = parseCombo(combo, platform)
    if (typeof stroke === 'string') return stroke
    strokes.push(stroke)
  }
  return strokes.length > 0 ? strokes : 'key needs text: key names such as Enter, or combinations such as cmd+a.'
}

export function modifierMask(names: string[], platform: NodeJS.Platform): number | string {
  let mask = 0
  for (const name of names) {
    const bit = modifierBit(name, platform)
    if (bit === undefined) return `Unknown modifier "${name}".`
    mask |= bit
  }
  return mask
}

export function clipboardKey(s: KeyStroke): boolean {
  if ((s.modifiers & (CTRL | META)) !== 0 && CLIPBOARD_LETTERS.has(s.code)) return true
  if (s.code === 'Delete') return (s.modifiers & SHIFT) !== 0
  return s.code === 'Insert' && (s.modifiers & (SHIFT | CTRL)) !== 0
}

export function keyInputs(s: KeyStroke): GuestKeyEvent[] {
  const modifiers = MODIFIERS.filter(([bit]) => (s.modifiers & bit) !== 0).map(([, name]) => name)
  const char: GuestKeyEvent[] = s.text === undefined ? [] : [{ type: 'char', keyCode: s.key.length === 1 ? s.text : s.key, modifiers }]
  return [{ type: 'keyDown', keyCode: s.key, modifiers }, ...char, { type: 'keyUp', keyCode: s.key, modifiers }]
}

function parseCombo(combo: string, platform: NodeJS.Platform): KeyStroke | string {
  const parts = combo.split('+')
  const keyName = parts.pop() ?? ''
  const mask = modifierMask(parts, platform)
  if (typeof mask === 'string') return mask
  const def = keyDef(keyName)
  if (!def) return `Unknown key "${keyName}".`
  const [key, code, plain] = def
  const shifted = (mask & SHIFT) !== 0 && key.length === 1
  const text = (mask & (ALT | CTRL | META)) === 0 && plain !== undefined ? (shifted ? plain.toUpperCase() : plain) : undefined
  return { key, code, text, modifiers: mask, command: macCommand(key, mask, platform) }
}

function keyDef(name: string): KeyDef | undefined {
  const named = NAMED[name.toLowerCase().replace(/_/g, '')]
  if (named) return named
  const f = /^f([1-9]|1[0-2])$/i.exec(name)?.[1]
  if (f) return [`F${f}`, `F${f}`]
  if ([...name].length !== 1) return undefined
  return charDef(name)
}

function charDef(ch: string): KeyDef {
  const lower = ch.toLowerCase()
  if (/^[a-z]$/.test(lower)) return [lower, `Key${lower.toUpperCase()}`, lower]
  if (/^\d$/.test(ch)) return [ch, `Digit${ch}`, ch]
  return [ch, '', ch]
}

function modifierBit(name: string, platform: NodeJS.Platform): number | undefined {
  switch (name.toLowerCase()) {
    case 'alt':
    case 'option':
    case 'opt':
      return ALT
    case 'ctrl':
    case 'control':
      return CTRL
    case 'meta':
    case 'super':
    case 'win':
      return META
    case 'cmd':
    case 'command':
      return platform === 'darwin' ? META : CTRL
    case 'shift':
      return SHIFT
    default:
      return undefined
  }
}

function macCommand(key: string, mask: number, platform: NodeJS.Platform): string | undefined {
  if (platform !== 'darwin' || (mask & ~SHIFT) !== META) return undefined
  if (key === 'z' && (mask & SHIFT) !== 0) return 'redo'
  return (mask & SHIFT) === 0 ? MAC_COMMANDS[key] : undefined
}
