// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../../store'
import { shellState, type ShellState } from './shellState'

export { knowsForeground, shellState, type ShellState } from './shellState'

export function useShellState(terminalId: string): ShellState {
  return useStore((s) => {
    for (const list of Object.values(s.terminals)) {
      const t = list.find((x) => x.terminalId === terminalId)
      if (t) return shellState(t)
    }
    return 'idle'
  })
}

export function useShellsRunning(sessionId: string | null): number {
  return useStore((s) =>
    sessionId ? (s.terminals[sessionId] ?? []).filter((t) => shellState(t) === 'running').length : 0
  )
}
