// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ComputerDesktop } from '../ports'
import { parseKeyCombo, type KeyCombo } from './platform/key-combo'

const SYSTEM: Record<ComputerDesktop['platform'], ReadonlySet<string>> = {
  darwin: new Set([
    'cmd+space',
    'ctrl+space',
    'alt+cmd+space',
    'cmd+ctrl+space',
    'alt+cmd+escape',
    'cmd+ctrl+q',
    'cmd+shift+q',
    'alt+cmd+shift+q'
  ]),
  win32: new Set(['ctrl+escape', 'ctrl+shift+escape'])
}

const SYSTEM_MODIFIER: Record<ComputerDesktop['platform'], KeyCombo['modifiers'][number]> = { darwin: 'fn', win32: 'cmd' }

function parsed(combo: string): KeyCombo | undefined {
  try {
    return parseKeyCombo(combo)
  } catch {
    return undefined
  }
}

export function isSystemCombo(combo: string, platform: ComputerDesktop['platform']): boolean {
  const keys = parsed(combo)
  if (!keys) return false
  if (keys.modifiers.includes(SYSTEM_MODIFIER[platform])) return true
  return SYSTEM[platform].has([...[...keys.modifiers].sort(), keys.key].join('+'))
}

export const isEscapeCombo = (combo: string): boolean => parsed(combo)?.key === 'escape'
