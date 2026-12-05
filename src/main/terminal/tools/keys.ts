// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const KEY_NAMES = [
  'Enter',
  'Tab',
  'Escape',
  'Backspace',
  'Up',
  'Down',
  'Left',
  'Right',
  'Ctrl+C',
  'Ctrl+D',
  'Ctrl+Z',
  'Ctrl+L',
  'Ctrl+U'
] as const

export type KeyName = (typeof KEY_NAMES)[number]

const BYTES: Record<KeyName, string> = {
  Enter: '\r',
  Tab: '\t',
  Escape: '\x1b',
  Backspace: '\x7f',
  Up: '\x1b[A',
  Down: '\x1b[B',
  Right: '\x1b[C',
  Left: '\x1b[D',
  'Ctrl+C': '\x03',
  'Ctrl+D': '\x04',
  'Ctrl+Z': '\x1a',
  'Ctrl+L': '\x0c',
  'Ctrl+U': '\x15'
}

const ENTER = '⏎'

const CONTROL = /[\x00-\x08\x0a-\x1f\x7f]/

export function isOneLine(command: string): boolean {
  return command.trim() !== '' && !CONTROL.test(command)
}

export function keyBytes(text: string | undefined, keys: readonly KeyName[] | undefined): string {
  const typed = (text ?? '').replace(/\r\n?|\n/g, '\r')
  return typed + (keys ?? []).map((k) => BYTES[k]).join('')
}

const visible = (text: string): string =>
  text
    .replace(/\r\n?|\n/g, ENTER)
    .replace(/[\x00-\x1f\x7f]/g, (c) => (c === '\t' ? '⇥' : `^${String.fromCharCode(c.charCodeAt(0) ^ 64)}`))

export function keysLabel(text: string | undefined, keys: readonly KeyName[] | undefined): string {
  const parts = text ? [visible(text)] : []
  let afterText = parts.length > 0
  for (const key of keys ?? []) {
    if (key === 'Enter' && afterText) parts[parts.length - 1] += ENTER
    else parts.push(key === 'Enter' ? ENTER : key)
    afterText = false
  }
  return parts.join(' ')
}
