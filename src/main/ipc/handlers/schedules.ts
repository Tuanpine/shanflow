// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduleAnswer, ScheduleDraft } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

type ScheduleCommand =
  | 'listSchedules'
  | 'saveSchedule'
  | 'deleteSchedule'
  | 'setScheduleEnabled'
  | 'runScheduleNow'
  | 'answerScheduleProposal'

export function scheduleHandlers(ctx: HandlerContext): HandlersFor<ScheduleCommand> {
  return {
    listSchedules: () => ctx.schedules.list(),
    saveSchedule: (draft: ScheduleDraft) => ctx.schedules.save(draft, 'user'),
    deleteSchedule: (id: string) => ctx.schedules.delete(id),
    setScheduleEnabled: (id: string, enabled: boolean) => ctx.schedules.setEnabled(id, enabled),
    runScheduleNow: (id: string) => ctx.schedules.runNow(id),
    answerScheduleProposal: (requestId: string, answer: ScheduleAnswer) => ctx.schedules.answerProposal(requestId, answer)
  }
}
