// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WorktreeFacts } from '@shared/protocol'
import type { GitWorktree } from '../vcs/worktree'

export interface WorktreeGitService {
  list(projectPath: string): Promise<GitWorktree[]>
  add(projectPath: string, wtPath: string, branch: string, createOffBase?: string): Promise<string>
  remove(
    projectPath: string,
    wtPath: string,
    opts: { force: boolean; deleteBranch?: string | undefined; forceDeleteBranch?: boolean }
  ): Promise<void>
  facts(wtPath: string, branch: string, base: string): Promise<WorktreeFacts>
  seed(projectPath: string, wtPath: string): Promise<number>
  init(projectPath: string): Promise<string | null>
  changedFiles?(projectPath: string): Promise<number>
  carry?(projectPath: string, wtPath: string): Promise<void>
}
