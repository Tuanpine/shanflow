// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ComputerAction } from '../../ports'

const LOOK_ACTIONS: ReadonlySet<ComputerAction['action']> = new Set([
  'screenshot',
  'zoom',
  'wait',
  'scroll',
  'scroll_to',
  'hover'
])

export function isLookAction(action: ComputerAction['action']): boolean {
  return LOOK_ACTIONS.has(action)
}
