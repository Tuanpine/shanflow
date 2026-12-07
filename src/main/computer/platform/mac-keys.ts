// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { KeyCombo, Modifier } from './key-combo'

export interface MacKeyStroke {
  code: number
  modifiers: number[]
  flags: number
}

const CODES: Record<string, number> = {
  a: 0, s: 1, d: 2, f: 3, h: 4, g: 5, z: 6, x: 7, c: 8, v: 9, b: 11, q: 12, w: 13, e: 14, r: 15, y: 16, t: 17,
  '1': 18, '2': 19, '3': 20, '4': 21, '6': 22, '5': 23, '=': 24, '9': 25, '7': 26, '-': 27, '8': 28, '0': 29,
  ']': 30, o: 31, u: 32, '[': 33, i: 34, p: 35, l: 37, j: 38, "'": 39, k: 40, ';': 41, '\\': 42, ',': 43,
  '/': 44, n: 45, m: 46, '.': 47, '`': 50,
  enter: 36, tab: 48, space: 49, backspace: 51, escape: 53, delete: 117,
  home: 115, end: 119, pageup: 116, pagedown: 121, left: 123, right: 124, down: 125, up: 126,
  f1: 122, f2: 120, f3: 99, f4: 118, f5: 96, f6: 97, f7: 98, f8: 100, f9: 101, f10: 109, f11: 103, f12: 111
}

const MODIFIER_KEYS: Record<Modifier, { code: number; flag: number }> = {
  shift: { code: 56, flag: 1 << 17 },
  ctrl: { code: 59, flag: 1 << 18 },
  alt: { code: 58, flag: 1 << 19 },
  cmd: { code: 55, flag: 1 << 20 },
  fn: { code: 63, flag: 1 << 23 }
}

export function macKeyStroke(combo: KeyCombo): MacKeyStroke {
  const code = CODES[combo.key]
  if (code === undefined) throw new Error(`Key "${combo.key}" has no Mac key code`)
  const mods = combo.modifiers.map((m) => MODIFIER_KEYS[m])
  return { code, modifiers: mods.map((m) => m.code), flags: mods.reduce((sum, m) => sum | m.flag, 0) }
}
