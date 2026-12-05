// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HandlerContext, HandlersFor } from '../handler-context'

export function permissionHandlers(
  ctx: HandlerContext
): HandlersFor<'answerPermission' | 'answerQuestion' | 'answerPlanDecision'> {
  return {
    answerPermission: (requestId: string, decision) => ctx.manager.gates.answerPermission(requestId, decision),
    answerQuestion: (requestId: string, answers: string[][] | null, sessionId: string) =>
      ctx.manager.gates.answerQuestion(requestId, answers, sessionId),
    answerPlanDecision: (requestId: string, decision) => ctx.manager.plans.answerPlanDecision(requestId, decision)
  }
}
