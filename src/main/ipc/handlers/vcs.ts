// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ChangePick, PrDraft, PushFixRequest } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function vcsHandlers(
  ctx: HandlerContext
): HandlersFor<
  | 'probeVcsCapabilities'
  | 'draftCommitMessage'
  | 'draftPr'
  | 'listPrParticipants'
  | 'trackFiles'
  | 'ignoreFiles'
  | 'commitChanges'
  | 'commitPicks'
  | 'pushBranch'
  | 'runPushFix'
  | 'createPr'
> {
  return {
    probeVcsCapabilities: (sessionId: string) => ctx.manager.vcs.probeVcs(sessionId),
    draftCommitMessage: (sessionId: string, paths: string[]) => ctx.manager.vcs.draftCommit(sessionId, paths),
    draftPr: (sessionId: string, base?: string) => ctx.manager.vcs.draftPr(sessionId, base),
    listPrParticipants: (sessionId: string) => ctx.manager.vcs.listPrParticipants(sessionId),
    trackFiles: (sessionId: string, paths: string[]) => ctx.manager.vcs.trackFiles(sessionId, paths),
    ignoreFiles: (sessionId: string, paths: string[]) => ctx.manager.vcs.ignoreFiles(sessionId, paths),
    commitChanges: (sessionId: string, paths: string[], message: string) =>
      ctx.manager.vcs.commitChanges(sessionId, paths, message),
    commitPicks: (sessionId: string, picks: ChangePick[], message: string) =>
      ctx.manager.vcs.commitPicks(sessionId, picks, message),
    pushBranch: (sessionId: string) => ctx.manager.vcs.pushBranch(sessionId),
    runPushFix: (sessionId: string, req: PushFixRequest) => ctx.manager.vcs.runPushFix(sessionId, req),
    createPr: (sessionId: string, draft: PrDraft) => ctx.manager.vcs.createPr(sessionId, draft)
  }
}
