// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WorktreeBranchPick } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function worktreeHandlers(
  ctx: HandlerContext
): HandlersFor<'getWorktreeSetup' | 'initGit' | 'listWorktrees' | 'createWorktree' | 'changedFileCount' | 'moveToWorktree' | 'getWorktreeFacts' | 'removeWorktree'> {
  return {
    getWorktreeSetup: (projectId: string) => ctx.manager.worktrees.setupForProject(projectId),
    initGit: (projectId: string) => ctx.manager.worktrees.initGitForProject(projectId),
    listWorktrees: (projectId: string) => ctx.manager.worktrees.listForProject(projectId),
    createWorktree: (projectId: string, name: string, branch?: WorktreeBranchPick) =>
      ctx.manager.worktrees.createForProject(projectId, name, branch),
    changedFileCount: (projectId: string) => ctx.manager.worktrees.changedFilesForProject(projectId),
    moveToWorktree: (sessionId: string, name: string) => ctx.manager.moveToWorktree(sessionId, name),
    getWorktreeFacts: (_projectId: string, path: string) => ctx.manager.worktrees.factsForPath(path),
    removeWorktree: (projectId: string, path: string) => ctx.manager.removeWorktree(projectId, path)
  }
}
