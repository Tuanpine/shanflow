// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useMemo } from 'react'
import type { BranchChanges } from '@shared/protocol'
import { useStore } from '../../store'
import type { ReviewScope } from './ScopeChip'

export interface CompareScope {
  revScope: ReviewScope
  setRevScope: (scope: ReviewScope) => void
  branchChanges: BranchChanges | null
}

export function useCompareScope(activeId: string | null): CompareScope {
  const base = useStore((s) => (s.compareBase && s.compareBase.sessionId === activeId ? s.compareBase.base : null))
  const branchChanges = useStore((s) =>
    base != null && s.reviewVcs.branchBase === base ? s.reviewVcs.branchChanges : null
  )
  const changes = useStore((s) => (activeId ? s.changes[activeId] : undefined))
  const setCompareBase = useStore((s) => s.setCompareBase)

  const workingSig = useMemo(
    () => (changes?.files ?? []).map((f) => `${f.path}\0${f.additions}\0${f.deletions}`).join('\n'),
    [changes]
  )
  useEffect(() => {
    if (activeId && base != null) void useStore.getState().loadBranchChanges(activeId, base, workingSig)
  }, [activeId, base, workingSig])

  const revScope = useMemo<ReviewScope>(() => (base != null ? { kind: 'branch', base } : { kind: 'working' }), [base])
  const setRevScope = useCallback(
    (scope: ReviewScope) => {
      if (activeId) setCompareBase(activeId, scope.kind === 'branch' ? scope.base : null)
    },
    [activeId, setCompareBase]
  )
  return { revScope, setRevScope, branchChanges }
}
