// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useMemo } from 'react'
import type { BranchChanges } from '@shared/protocol'
import { useStore } from '../../store'
import { scopeKey } from '../../store/slices/review-vcs'
import type { ReviewScope } from './ScopeChip'

export interface CompareScope {
  revScope: ReviewScope
  setRevScope: (scope: ReviewScope) => void
  branchChanges: BranchChanges | null
}

export function useCompareScope(activeId: string | null): CompareScope {
  const base = useStore((s) => (s.compareBase && s.compareBase.sessionId === activeId ? s.compareBase.base : null))
  const branch = useStore((s) => (s.compareBase?.sessionId === activeId ? s.compareBase?.branch : undefined))
  const branchChanges = useStore((s) =>
    base != null && s.reviewVcs.branchBase === scopeKey(base, branch) ? s.reviewVcs.branchChanges : null
  )
  const changes = useStore((s) => (activeId ? s.changes[activeId] : undefined))
  const setCompareBase = useStore((s) => s.setCompareBase)

  const workingSig = useMemo(
    () => (changes?.files ?? []).map((f) => `${f.path}\0${f.additions}\0${f.deletions}`).join('\n'),
    [changes]
  )
  const sig = branch ? '' : workingSig
  useEffect(() => {
    if (activeId && base != null) void useStore.getState().loadBranchChanges(activeId, base, sig, branch)
  }, [activeId, base, sig, branch])

  const revScope = useMemo<ReviewScope>(
    () => (base == null ? { kind: 'working' } : branch ? { kind: 'branch', base, branch } : { kind: 'branch', base }),
    [base, branch]
  )
  const setRevScope = useCallback(
    (scope: ReviewScope) => {
      if (!activeId) return
      if (scope.kind === 'working') setCompareBase(activeId, null)
      else setCompareBase(activeId, scope.base, scope.branch)
    },
    [activeId, setCompareBase]
  )
  return { revScope, setRevScope, branchChanges }
}
