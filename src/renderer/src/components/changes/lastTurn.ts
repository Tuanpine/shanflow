// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useShallow } from 'zustand/react/shallow'
import { useStore, type ThreadItem } from '../../store'
import { holdsAnchor } from '../../store/turn-settle'
import type { LastTurnChanges, ReviewScope } from './ScopeChip'

function turnDiffSummary(items: ThreadItem[], start: number, end: number): LastTurnChanges | null {
  const paths: string[] = []
  const seen = new Set<string>()
  let additions = 0
  let deletions = 0
  let checkpointUuid: string | undefined
  for (let i = start; i < end; i++) {
    const it = items[i]!
    if (holdsAnchor(it) && checkpointUuid === undefined) checkpointUuid = it.checkpointUuid
    if (it.role !== 'action' || !it.diff) continue
    additions += it.diff.additions
    deletions += it.diff.deletions
    if (!seen.has(it.diff.path)) {
      seen.add(it.diff.path)
      paths.push(it.diff.path)
    }
  }
  return paths.length
    ? { paths: paths.join('\n'), files: paths.length, additions, deletions, checkpointUuid }
    : null
}

interface DiffTurn {
  start: number
  end: number
  changes: LastTurnChanges | null
}

const diffTurns = new WeakMap<ThreadItem[], DiffTurn | null>()

function latestDiffTurn(items: ThreadItem[] | undefined): DiffTurn | null {
  if (!items?.length) return null
  let turn = diffTurns.get(items)
  if (turn === undefined) {
    const at = scanDiffTurn(items)
    turn = at && { ...at, changes: turnDiffSummary(items, at.start, at.end) }
    diffTurns.set(items, turn)
  }
  return turn
}

function scanDiffTurn(items: ThreadItem[]): { start: number; end: number } | null {
  let end = items.length
  while (end > 0) {
    let start = end
    while (start > 0 && items[start - 1]!.role !== 'user') start--
    for (let i = start; i < end; i++) {
      const it = items[i]!
      if (it.role === 'action' && it.diff) return { start, end }
    }
    end = start - 1
  }
  return null
}

export function lastTurnChanges(items: ThreadItem[] | undefined): LastTurnChanges | null {
  return latestDiffTurn(items)?.changes ?? null
}

export interface LastTurnFrame {
  lastTurn: LastTurnChanges | null
  turnScoped: boolean
  scopeToLastTurn: () => void
}

export function useLastTurnFrame(
  activeId: string | null,
  branchScoped: boolean,
  setScope: (s: ReviewScope) => void
): LastTurnFrame {
  const changesScope = useStore((s) => s.changesScope)
  const scopeChangesToTurn = useStore((s) => s.scopeChangesToTurn)
  const lastTurn = useStore(
    useShallow((s) => lastTurnChanges(s.activeId ? s.threads[s.activeId] : undefined))
  )
  const turnScoped =
    !branchScoped &&
    lastTurn != null &&
    changesScope != null &&
    changesScope.sessionId === activeId &&
    changesScope.paths.join('\n') === lastTurn.paths
  const scopeToLastTurn = (): void => {
    if (!activeId || !lastTurn) return
    setScope({ kind: 'working' })
    scopeChangesToTurn({
      sessionId: activeId,
      paths: lastTurn.paths.split('\n'),
      files: lastTurn.files,
      additions: lastTurn.additions,
      deletions: lastTurn.deletions,
      checkpointUuid: lastTurn.checkpointUuid
    })
  }
  return { lastTurn, turnScoped, scopeToLastTurn }
}
