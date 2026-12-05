// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { StartAnswer } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function nestingHandlers(ctx: HandlerContext): HandlersFor<'answerStartSessions' | 'detachSession'> {
  return {
    answerStartSessions: (requestId: string, answers: StartAnswer[]) =>
      ctx.manager.gates.answerStartSessions(requestId, answers),
    detachSession: (childId: string) => ctx.manager.detachSession(childId)
  }
}
