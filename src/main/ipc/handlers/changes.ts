// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RecapMode } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function changesHandlers(
  ctx: HandlerContext
): HandlersFor<
  | 'getChanges'
  | 'gitBranch'
  | 'listBranches'
  | 'getBranchChanges'
  | 'getBranchTipChanges'
  | 'recapChanges'
  | 'watchChanges'
  | 'unwatchChanges'
  | 'gitLog'
  | 'gitCommitChanges'
  | 'gitFileLog'
  | 'listBranchesAt'
  | 'diffFileWithBranch'
  | 'readFileAtRef'
> {
  return {
    getChanges: (sessionId: string) => ctx.manager.vcs.getChanges(sessionId),
    gitBranch: (sessionId: string) => ctx.manager.vcs.gitBranch(sessionId),
    listBranches: (sessionId: string) => ctx.manager.vcs.listBranches(sessionId),
    getBranchChanges: (sessionId: string, base: string) => ctx.manager.vcs.getBranchChanges(sessionId, base),
    getBranchTipChanges: (sessionId: string, branch: string, base: string) =>
      ctx.manager.vcs.getBranchTipChanges(sessionId, branch, base),
    recapChanges: (sessionId: string, mode: RecapMode) => ctx.manager.vcs.recapChanges(sessionId, mode),
    watchChanges: (sessionId: string) => ctx.watches.acquire(sessionId),
    unwatchChanges: (sessionId: string) => ctx.watches.release(sessionId),
    gitLog: (sessionId: string, skip: number) => ctx.manager.vcs.gitLog(sessionId, skip),
    gitCommitChanges: (sessionId: string, hash: string) => ctx.manager.vcs.gitCommitChanges(sessionId, hash),
    gitFileLog: (path: string, skip: number) => ctx.manager.vcs.gitFileLog(path, skip),
    listBranchesAt: (path: string) => ctx.manager.vcs.listBranchesAt(path),
    diffFileWithBranch: (path: string, branch: string) => ctx.manager.vcs.diffFileWithBranch(path, branch),
    readFileAtRef: (sessionId: string, ref: string, path: string) => ctx.manager.vcs.readFileAtRef(sessionId, ref, path)
  }
}
