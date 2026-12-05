// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { MoveToWorktreeResult, ProjectId, ProjectWorktree, WorktreeBranchPick } from '@shared/protocol'
import { MOVE_HELD } from '../worktree-move'

export const api = (): typeof window.api => window.api

export interface WorktreeRetry {
  projectId: ProjectId
  name: string
  pick: WorktreeBranchPick | null
  error: { field: 'name' | 'branch'; text: string }
}

export const NAME_USED = 'Name already used'

export const refusalOf = (res: Exclude<MoveToWorktreeResult, { ok: true }>): WorktreeRetry['error'] => {
  if (res.reason === 'git') return { field: res.field, text: res.message }
  if (res.reason === 'busy') return { field: 'branch', text: MOVE_HELD }
  return { field: 'name', text: res.reason === 'duplicate' ? NAME_USED : 'Not a usable name' }
}

export async function quietly<T>(read: () => Promise<T>): Promise<T | null> {
  try {
    return await read()
  } catch {
    return null
  }
}

export const withOne = (list: ProjectWorktree[] | undefined, wt: ProjectWorktree): ProjectWorktree[] => [
  ...(list ?? []).filter((w) => w.path !== wt.path),
  wt
]

