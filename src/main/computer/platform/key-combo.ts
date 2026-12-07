// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type Modifier = 'cmd' | 'ctrl' | 'alt' | 'shift' | 'fn'

export interface KeyCombo {
  modifiers: Modifier[]
  key: string
}

const MODIFIERS: Record<string, Modifier> = {
  cmd: 'cmd',
  command: 'cmd',
  meta: 'cmd',
  super: 'cmd',
  win: 'cmd',
  windows: 'cmd',
  ctrl: 'ctrl',
  control: 'ctrl',
  alt: 'alt',
  option: 'alt',
  opt: 'alt',
  shift: 'shift',
  fn: 'fn'
}

const NAMED_KEYS: Record<string, string> = {
  enter: 'enter',
  return: 'enter',
  tab: 'tab',
  escape: 'escape',
  esc: 'escape',
  backspace: 'backspace',
  delete: 'delete',
  del: 'delete',
  forwarddelete: 'delete',
  space: 'space',
  up: 'up',
  arrowup: 'up',
  down: 'down',
  arrowdown: 'down',
  left: 'left',
  arrowleft: 'left',
  right: 'right',
  arrowright: 'right',
  home: 'home',
  end: 'end',
  pageup: 'pageup',
  pgup: 'pageup',
  pagedown: 'pagedown',
  pgdn: 'pagedown',
  plus: '=',
  minus: '-'
}

const SHIFTED: Record<string, string> = {
  '~': '`',
  '!': '1',
  '@': '2',
  '#': '3',
  $: '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
  _: '-',
  '+': '=',
  '{': '[',
  '}': ']',
  '|': '\\',
  ':': ';',
  '"': "'",
  '<': ',',
  '>': '.',
  '?': '/'
}

const PLAIN_CHARS = /^[a-z0-9`\-=[\]\\;',./]$/
const FUNCTION_KEY = /^f([1-9]|1[0-2])$/

export function parseKeyCombo(combo: string): KeyCombo {
  const text = combo.trim()
  const plusKey = text.endsWith('++') || text === '+'
  const tokens = (plusKey ? text.slice(0, -1) : text).split('+').map((t) => t.trim())
  if (plusKey) tokens[tokens.length - 1] = '+'
  const keyToken = tokens.pop() ?? ''
  const modifiers = new Set(tokens.filter((t) => t !== '').map(modifierOf))
  const { key, shift } = keyOf(keyToken)
  if (shift) modifiers.add('shift')
  return { modifiers: [...modifiers], key }
}

function modifierOf(token: string): Modifier {
  const modifier = MODIFIERS[token.toLowerCase()]
  if (!modifier) throw new Error(`Unknown modifier "${token}"`)
  return modifier
}

function keyOf(token: string): { key: string; shift: boolean } {
  if (token.length === 1) {
    const shifted = SHIFTED[token]
    if (shifted) return { key: shifted, shift: true }
    const lower = token.toLowerCase()
    if (PLAIN_CHARS.test(lower)) return { key: lower, shift: false }
  }
  const name = token.toLowerCase().replace(/[_\s-]/g, '')
  const named = NAMED_KEYS[name] ?? (FUNCTION_KEY.test(name) ? name : undefined)
  if (!named) throw new Error(`Unknown key "${token}"`)
  return { key: named, shift: false }
}

export function textParts(text: string, max = 20): string[] {
  const parts: string[] = []
  let current = ''
  for (const ch of text.replace(/\r\n?/g, '\n')) {
    if (ch === '\n' || ch === '\t') {
      if (current) parts.push(current)
      parts.push(ch)
      current = ''
      continue
    }
    if (current.length + ch.length > max) {
      parts.push(current)
      current = ''
    }
    current += ch
  }
  if (current) parts.push(current)
  return parts
}
