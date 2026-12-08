// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunPatch, SmartRunWorktree } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function smartRunHandlers(
  ctx: HandlerContext
): HandlersFor<
  | 'listSmartRuns'
  | 'createSmartRun'
  | 'updateSmartRun'
  | 'deleteSmartRun'
  | 'reanalyzeSmartRun'
  | 'runSmartRun'
  | 'stopSmartRun'
  | 'restartSmartRun'
  | 'steerSmartRun'
  | 'answerSmartRun'
> {
  return {
    listSmartRuns: (projectId: string) => ctx.smartRuns.list(projectId),
    createSmartRun: (projectId: string, name: string, description: string, worktree?: SmartRunWorktree) => {
      const made = ctx.smartRuns.create(projectId, name, description, worktree)
      ctx.analytics.count('smartRun.created')
      return made
    },
    updateSmartRun: (runId: string, patch: SmartRunPatch) => ctx.smartRuns.update(runId, patch),
    deleteSmartRun: (runId: string) => ctx.smartRuns.delete(runId),
    reanalyzeSmartRun: (runId: string) => ctx.smartRuns.reanalyze(runId),
    runSmartRun: (runId: string) => {
      ctx.analytics.count('smartRun.ran')
      return ctx.smartRuns.run(runId)
    },
    stopSmartRun: (runId: string) => ctx.smartRuns.stop(runId),
    restartSmartRun: (runId: string) => {
      ctx.analytics.count('smartRun.ran')
      return ctx.smartRuns.restart(runId)
    },
    steerSmartRun: (runId: string, text: string) => ctx.smartRuns.steer(runId, text),
    answerSmartRun: (runId: string, text: string) => ctx.smartRuns.answer(runId, text)
  }
}
