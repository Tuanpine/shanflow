// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BranchChanges, ChangesSummary, FileChange, SessionWorktree } from '@shared/protocol'
import type { TurnChangesScope } from '../../store/types'
import { reviewEmptyLine } from '../review/reviewLogic'
import { type ReviewScope } from './ScopeChip'

export interface ChangesTreeView {
  files: FileChange[]
  hiddenByScope: number
  emptyMessage: string
  offer: { branch: string; base: string } | null
}

function branchEmpty(branchChanges: BranchChanges | null, base: string, branch: string | undefined): string {
  if (branchChanges?.mergeBase != null) return `No differences from ${base}.`
  return (
    reviewEmptyLine({ branchScoped: true, workingSummary: null, fileCount: 0, branchChanges, base, branch }) ??
    `No differences from ${base}.`
  )
}

export function changesTreeView(input: {
  dockFiles: FileChange[]
  changesScope: TurnChangesScope | null
  activeId: string | null
  branchScoped: boolean
  changes: ChangesSummary | undefined
  revScope: ReviewScope
  branchChanges: BranchChanges | null
  worktree: SessionWorktree | null
}): ChangesTreeView {
  const { dockFiles, changesScope, activeId, branchScoped, changes, revScope, branchChanges, worktree } = input
  const turnScoped = !branchScoped && changesScope != null && changesScope.sessionId === activeId
  const files = turnScoped ? dockFiles.filter((f) => changesScope.paths.includes(f.path)) : dockFiles
  const hiddenByScope = turnScoped ? dockFiles.length - files.length : 0
  const isolatedClean = !turnScoped && !branchScoped && worktree != null && changes?.isGit === true
  const emptyMessage = turnScoped
    ? 'None of this turn’s edited files are in the working tree now — they may be committed or reverted.'
    : revScope.kind === 'branch'
      ? branchEmpty(branchChanges, revScope.base, revScope.branch)
      : changes && !changes.isGit
        ? 'Not a git repository — changes view needs version control.'
        : isolatedClean
          ? 'No uncommitted changes in this worktree.'
          : 'No changes yet — diffs appear here as the agent works.'
  return {
    files,
    hiddenByScope,
    emptyMessage,
    offer: isolatedClean ? { branch: worktree.branch, base: worktree.base } : null
  }
}
