// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RunWhy, ScheduledTask, ScheduleView } from '@shared/protocol'
import { frequency, nextFire } from '@shared/schedule-time'
import { hasRunning } from './run-log'

export const scanFloor = (task: ScheduledTask): number => Math.max(task.lastScheduledFor ?? 0, task.enabledAt)

export function nextFireAt(task: ScheduledTask, now: number): number | null {
  if (!task.enabled) return null
  const next = nextFire(task.when, Math.max(scanFloor(task), now), task.enabledAt)
  return next !== null && task.expiresAt !== undefined && next >= task.expiresAt ? null : next
}

export function toView(task: ScheduledTask, now: number, held: RunWhy | undefined): ScheduleView {
  return {
    ...task,
    nextFireAt: nextFireAt(task, now),
    frequency: frequency(task.when, now, task.enabledAt),
    running: hasRunning(task),
    held
  }
}
