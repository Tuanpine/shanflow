// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WorktreeBranchPick } from '@shared/protocol'
import { sanitizeBranch, typedWorktreeName } from '@shared/worktree-names'
import type { GitInfo } from '../../store/slices/worktree'
import { relTime } from '../lib/rel-time'

export type BranchChoice = WorktreeBranchPick | null

export const nameFromBranch = (branch: string): string => typedWorktreeName(branch.replace(/\//g, '-'))

export interface BranchRow {
  name: string
  age: string
}

export function branchRows(git: GitInfo | undefined, q: string, now: number): { newName: string | null; rows: BranchRow[] } {
  const typed = q.trim()
  const all = [...(git?.branches ?? [])].sort((a, b) => b.lastCommitAt - a.lastCommitAt)
  const rows = all
    .filter((b) => b.name.toLowerCase().includes(typed.toLowerCase()))
    .map((b) => ({ name: b.name, age: relTime(b.lastCommitAt, now) }))
  const exact = all.some((b) => b.name === typed)
  return { newName: exact ? null : typed ? sanitizeBranch(typed) : '', rows }
}
