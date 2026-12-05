// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduleView, Session } from '@shared/protocol'
import { runRowSessionIds } from '../../store/schedule-selectors'

export interface TaskRun {
  task: ScheduleView
  session: Session
}

export function splitTaskRuns(
  sessions: readonly Session[],
  schedules: readonly ScheduleView[]
): { sessions: Session[]; taskRuns: TaskRun[] } {
  const { shown, hidden } = runRowSessionIds(schedules, sessions)
  const byId = new Map<string, Session>(sessions.map((s) => [s.id, s]))
  const taskRuns = schedules.flatMap((task) => {
    const session = byId.get(shown.get(task.id) ?? '')
    return session ? [{ task, session }] : []
  })
  const out = new Set([...hidden, ...shown.values()])
  return { sessions: sessions.filter((s) => !out.has(s.id)), taskRuns }
}
