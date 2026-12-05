// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, PlanStep } from '@shared/protocol'
import { completionsFor, type ItemCompletion } from './cards'
import { dropUnknown } from './server/known-wire'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { ThreadItem } from './server/protocol/v2/ThreadItem'
import type { TurnPlanStep } from './server/protocol/v2/TurnPlanStep'
import type { TurnPlanStepStatus } from './server/protocol/v2/TurnPlanStepStatus'

const PLAN_STATUS: Record<TurnPlanStepStatus, PlanStep['status']> = {
  pending: 'pending',
  inProgress: 'in-progress',
  completed: 'done'
}

export function lateCompletionEvents(sessionId: string, item: ThreadItem, cwd: string): AgentEvent[] {
  if (item.type === 'webSearch') return []
  return completionsFor(item, cwd).flatMap((completion) => completionEvents(sessionId, completion))
}

export function completionEvents(sessionId: string, c: ItemCompletion): AgentEvent[] {
  const events: AgentEvent[] = []
  if (c.output) events.push({ type: 'output.delta', sessionId, actionId: c.actionId, chunk: c.output, ...(c.replace ? { replace: true } : {}) })
  events.push({
    type: 'action.updated',
    sessionId,
    actionId: c.actionId,
    status: c.status,
    ...(c.resultLabel !== undefined ? { resultLabel: c.resultLabel } : {}),
    ...(c.images ? { images: c.images } : {})
  })
  if (c.diff) events.push({ type: 'diff.ready', sessionId, actionId: c.actionId, change: c.diff })
  return events
}

export function noticeText(n: ServerNotification): string | undefined {
  switch (n.method) {
    case 'error':
      return `${n.params.error.message}${n.params.willRetry ? ' (retrying)' : ''}`
    case 'warning':
    case 'guardianWarning':
      return n.params.message
    case 'configWarning':
    case 'deprecationNotice':
      return n.params.summary
    default:
      return undefined
  }
}

export function planSteps(plan: TurnPlanStep[]): PlanStep[] {
  return plan.flatMap((step, index) => {
    const status: PlanStep['status'] | undefined = PLAN_STATUS[step.status]
    if (status === undefined) dropUnknown('TurnPlanStepStatus', step.status)
    return status === undefined ? [] : [{ id: `plan-${index}`, text: step.step, status }]
  })
}

export function frameIds(n: ServerNotification): { threadId: string | undefined; turnId: string | undefined } {
  const params: Record<string, unknown> = n.params
  const turn = params.turn
  const turnId = params.turnId ?? (typeof turn === 'object' && turn !== null && 'id' in turn ? turn.id : undefined)
  return {
    threadId: typeof params.threadId === 'string' ? params.threadId : undefined,
    turnId: typeof turnId === 'string' ? turnId : undefined
  }
}
