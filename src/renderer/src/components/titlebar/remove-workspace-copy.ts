// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduleView } from '@shared/protocol'
import type { Fact } from '../sidebar/FamilySheets'

const counted = (n: number, one: string, many: string): Fact | null => (n === 0 ? null : [n, n === 1 ? one : many])

export function scheduledTasksIn(schedules: readonly ScheduleView[], projectIds: ReadonlySet<string>): number {
  return schedules.filter((t) => t.target.kind === 'new-session' && projectIds.has(t.projectId)).length
}

export function removeBody(projects: number, running: number, tasks = 0): Fact[] {
  if (projects === 0) return ['No projects']
  return [
    counted(projects, 'project leaves', 'projects leave'),
    counted(tasks, 'schedule ends', 'schedules end'),
    counted(running, 'session stops', 'sessions stop'),
    projects === 1 ? 'its folder stays on disk' : 'folders stay on disk'
  ].filter((f) => f !== null)
}

export function removeProjectBody(sessions: number, tasks: number, running: number): Fact[] {
  return [
    counted(sessions, 'session leaves', 'sessions leave'),
    counted(tasks, 'schedule ends', 'schedules end'),
    counted(running, 'session stops', 'sessions stop'),
    'folder stays on disk'
  ].filter((f) => f !== null)
}
