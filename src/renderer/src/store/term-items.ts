// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunView, TerminalInfo, TerminalItemRef } from '@shared/protocol'
import type { State } from './types'

type ItemsState = Pick<State, 'activeId' | 'sessions' | 'terminals' | 'smartRuns' | 'termSel' | 'termAt'>

export type TermShown = TerminalInfo | SmartRunView

const NO_SHELLS: TerminalInfo[] = []
const NO_RUNS: SmartRunView[] = []

const MAX_TERMINALS = 3

export function terminalsFull(list: readonly TerminalInfo[] = NO_SHELLS): boolean {
  return list.filter((t) => !t.exit).length >= MAX_TERMINALS
}

export function isShell(item: TermShown): item is TerminalInfo {
  return 'terminalId' in item
}

export function refOf(item: TermShown): TerminalItemRef {
  return isShell(item) ? { kind: 'shell', id: item.terminalId } : { kind: 'run', id: item.id }
}

function listed(s: ItemsState): { shells: TerminalInfo[]; runs: SmartRunView[] } {
  if (!s.activeId) return { shells: NO_SHELLS, runs: NO_RUNS }
  const projectId = s.sessions.find((x) => x.id === s.activeId)?.projectId
  return { shells: s.terminals[s.activeId] ?? NO_SHELLS, runs: (projectId && s.smartRuns[projectId]) || NO_RUNS }
}

export function termShown(s: ItemsState): TermShown | null {
  const { shells, runs } = listed(s)
  const sel = s.termSel
  const hit = sel && (sel.kind === 'shell' ? shells.find((t) => t.terminalId === sel.id) : runs.find((r) => r.id === sel.id))
  if (hit) return hit
  return s.termAt === 'full' ? (shells[0] ?? runs[0] ?? null) : null
}

export function selectionAfterRemoving(s: ItemsState, gone: TerminalItemRef): TerminalItemRef | null {
  const shown = termShown(s)
  if (!shown || refOf(shown).kind !== gone.kind || refOf(shown).id !== gone.id) return s.termSel
  if (s.termAt !== 'full') return null
  const { shells, runs } = listed(s)
  const items = [...shells, ...runs].map(refOf)
  const i = items.findIndex((x) => x.kind === gone.kind && x.id === gone.id)
  return items[i + 1] ?? items[i - 1] ?? null
}
