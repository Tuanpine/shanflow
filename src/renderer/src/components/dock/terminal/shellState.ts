// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalInfo } from '@shared/protocol'

export type ShellState = 'running' | 'idle' | 'quiet' | 'exited'

export const knowsForeground = (t: Pick<TerminalInfo, 'tracked'>): boolean =>
  window.api.platform !== 'win32' || t.tracked === true

export const shellState = (t: Pick<TerminalInfo, 'busy' | 'exit' | 'tracked'>): ShellState =>
  t.exit ? 'exited' : t.busy ? 'running' : knowsForeground(t) ? 'idle' : 'quiet'
