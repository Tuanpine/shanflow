// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { KeyCombo, Modifier } from './key-combo'

export interface WinKeyStroke {
  vk: number
  extended: boolean
  modifiers: number[]
}

const VKS: Record<string, number> = {
  backspace: 0x08, tab: 0x09, enter: 0x0d, escape: 0x1b, space: 0x20,
  pageup: 0x21, pagedown: 0x22, end: 0x23, home: 0x24, left: 0x25, up: 0x26, right: 0x27, down: 0x28, delete: 0x2e,
  ';': 0xba, '=': 0xbb, ',': 0xbc, '-': 0xbd, '.': 0xbe, '/': 0xbf, '`': 0xc0, '[': 0xdb, '\\': 0xdc, ']': 0xdd, "'": 0xde
}

const EXTENDED = new Set([0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2e])

const MODIFIER_VKS: Record<Exclude<Modifier, 'fn'>, number> = { shift: 0x10, ctrl: 0x11, alt: 0x12, cmd: 0x5b }

function vkOf(key: string): number | undefined {
  if (/^[a-z]$/.test(key)) return key.toUpperCase().charCodeAt(0)
  if (/^[0-9]$/.test(key)) return key.charCodeAt(0)
  const fn = /^f(\d+)$/.exec(key)
  if (fn) return 0x6f + Number(fn[1])
  return VKS[key]
}

export function winKeyStroke(combo: KeyCombo): WinKeyStroke {
  const vk = vkOf(combo.key)
  if (vk === undefined) throw new Error(`Key "${combo.key}" has no Windows key code`)
  const modifiers = combo.modifiers.flatMap((m) => (m === 'fn' ? [] : [MODIFIER_VKS[m]]))
  return { vk, extended: EXTENDED.has(vk), modifiers }
}
