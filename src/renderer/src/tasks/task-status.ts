// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionTask } from '@shared/protocol'

export type TaskOutcome = 'running' | 'paused' | 'completed' | 'failed' | 'stopped'

export function taskOutcome(t: SessionTask): TaskOutcome {
  switch (t.status) {
    case 'pending':
    case 'running':
      return 'running'
    case 'paused':
    case 'completed':
    case 'failed':
    case 'stopped':
      return t.status
    default:
      return offContractOutcome(t.status)
  }
}

function offContractOutcome(_status: never): TaskOutcome {
  return 'completed'
}

export type TaskEndState = 'live' | 'done' | 'failed' | 'stopped'

export function taskEndState(t: SessionTask): TaskEndState {
  const outcome = taskOutcome(t)
  if (outcome === 'running' || outcome === 'paused') return 'live'
  if (outcome === 'completed') return 'done'
  return outcome
}

export function isStoppedByUser(t: SessionTask | undefined): boolean {
  return t?.status === 'stopped'
}

export function isTaskLive(t: SessionTask | undefined): boolean {
  const outcome = t && taskOutcome(t)
  return outcome === 'running' || outcome === 'paused'
}

export function isTaskRunning(t: SessionTask | undefined): boolean {
  return t !== undefined && taskOutcome(t) === 'running'
}

export function isTaskInterruptible(t: SessionTask): boolean {
  return t.status !== 'pending' && isTaskLive(t)
}

export const STALL_MS = 120_000

export function taskIdleMs(t: SessionTask, now: number): number | undefined {
  const anchor = t.progressAt ?? t.startedAt
  return anchor == null ? undefined : Math.max(0, now - anchor)
}

export function taskStalled(t: SessionTask | undefined, now: number): boolean {
  if (!t || t.taskType === 'local_bash' || !isTaskRunning(t)) return false
  const idle = taskIdleMs(t, now)
  return idle !== undefined && idle >= STALL_MS
}

export function taskElapsedMs(t: SessionTask, now: number): number | undefined {
  const base = t.usage?.durationMs
  const idle = isTaskRunning(t) ? taskIdleMs(t, now) : undefined
  return idle === undefined ? base : (base ?? 0) + idle
}
