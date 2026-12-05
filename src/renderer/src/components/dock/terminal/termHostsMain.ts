// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { CLAUDE_SIGN_IN_TERMINAL, type TerminalInfo } from '@shared/protocol'
import { useStore } from '../../../store'
import type { State } from '../../../store/types'
import { bindTermHosts, disposeHostsWhere, ensurePtyDispatch } from './termHosts'

function findTerminal(terminals: State['terminals'], terminalId: string): TerminalInfo | undefined {
  for (const list of Object.values(terminals)) {
    const t = list.find((x) => x.terminalId === terminalId)
    if (t) return t
  }
  return undefined
}

bindTermHosts({
  listen: (dispatch) => void window.api.onPtyData(dispatch),
  state: (terminalId, patch) => useStore.getState().applyTerminalState(terminalId, patch),
  exitOf: (terminalId) => findTerminal(useStore.getState().terminals, terminalId)?.exit
})

function undrawn(s: State): (terminalId: string) => boolean {
  const held = new Set(
    s.toolWindows.flatMap((w) => (w.tool === 'terminal' && w.scope.kind === 'project' ? [w.scope.projectId] : []))
  )
  const keep = new Set<string>()
  for (const [sessionId, list] of Object.entries(s.terminals)) {
    const projectId = s.sessions.find((x) => x.id === sessionId)?.projectId
    if (projectId && held.has(projectId)) continue
    for (const t of list) keep.add(t.terminalId)
  }
  return (terminalId) => !keep.has(terminalId) && !terminalId.startsWith(CLAUDE_SIGN_IN_TERMINAL)
}

useStore.subscribe((state, prev) => {
  if (state.terminals === prev.terminals && state.toolWindows === prev.toolWindows) return
  if (Object.values(state.terminals).some((l) => l.length > 0)) ensurePtyDispatch()
  disposeHostsWhere(undrawn(state))
})
