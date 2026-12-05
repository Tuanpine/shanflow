// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { State } from '../../../store/types'
import { terminalOnScreen } from '../../../store/dock-visibility'
import { toolInWindow } from '../../../store/tool-scope'
import { isShell, termShown } from '../../../store/term-items'
import { focusHost, hostFocused } from './termHosts'

export function focusShownTerminal(s: State): boolean {
  const shown = termShown(s)
  if (!shown || !isShell(shown) || !terminalOnScreen(s) || toolInWindow(s, 'terminal')) return false
  if (hostFocused(shown.terminalId)) return false
  return focusHost(shown.terminalId)
}
