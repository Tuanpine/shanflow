// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProjectId } from './brand'
import type { Session } from './domain'
import type { WorktreeFacts, WorktreeSetupInfo } from './domain'

export interface ProjectWorktree {
  projectId: ProjectId
  path: string
  name: string
  branch: string
  createdBranch: boolean
  createdAt: number
}

export interface WorktreeBranchPick {
  name: string
  existing: boolean
}

export type CreateWorktreeResult =
  | { ok: true; worktree: ProjectWorktree }
  | { ok: false; reason: 'duplicate' | 'invalid' }
  | { ok: false; reason: 'git'; message: string; field: 'name' | 'branch' }

export type MoveToWorktreeResult =
  | { ok: true; worktree: ProjectWorktree; session: Session }
  | Exclude<CreateWorktreeResult, { ok: true }>
  | { ok: false; reason: 'busy' }

export interface WorktreeApi {
  getWorktreeSetup(projectId: string): Promise<WorktreeSetupInfo>
  initGit(projectId: string): Promise<string | null>
  listWorktrees(projectId: string): Promise<ProjectWorktree[]>
  createWorktree(projectId: string, name: string, branch?: WorktreeBranchPick): Promise<CreateWorktreeResult>
  changedFileCount(projectId: string): Promise<number>
  moveToWorktree(sessionId: string, name: string): Promise<MoveToWorktreeResult>
  getWorktreeFacts(projectId: string, path: string): Promise<WorktreeFacts>
  removeWorktree(projectId: string, path: string): Promise<void>
}

export type WorktreeEvent = { type: 'worktrees.changed'; projectId: string; worktrees: ProjectWorktree[] }
