// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RunOutcome, RunWhy, ScheduledRun, ScheduledTask } from '@shared/protocol'
import type { FireSlot } from './schedule-types'

export const RUN_LOG_CAP = 50
const ERROR_TEXT_CAP = 500

export type RunPatch = Partial<Omit<ScheduledRun, 'id'>>
export type RunEnd = RunPatch & { outcome: RunOutcome }

interface RunIds {
  now: () => number
  newId: () => string
}

export function newRun(ids: RunIds, slot: FireSlot, outcome: RunOutcome): ScheduledRun {
  return { id: ids.newId(), scheduledFor: slot.scheduledFor, firedAt: ids.now(), reason: slot.reason, outcome }
}

export function withRun(task: ScheduledTask, run: ScheduledRun): ScheduledTask {
  const runs = [run, ...task.runs].filter((r, i) => i < RUN_LOG_CAP || r.outcome === 'running')
  return { ...task, runs }
}

export function withRunPatch(task: ScheduledTask, runId: string, patch: RunPatch): ScheduledTask {
  return { ...task, runs: task.runs.map((r) => (r.id === runId ? { ...r, ...patch } : r)) }
}

export function withQuitRuns(task: ScheduledTask): ScheduledTask {
  const quit: RunPatch = { outcome: 'failed', why: { kind: 'app-quit' } }
  return { ...task, runs: task.runs.map((r) => (r.outcome === 'running' ? { ...r, ...quit } : r)) }
}

export const hasRunning = (task: ScheduledTask): boolean => task.runs.some((r) => r.outcome === 'running')

export function errorWhy(error: unknown): RunWhy {
  const message = error instanceof Error ? error.message : String(error)
  return { kind: 'error', message: message.slice(0, ERROR_TEXT_CAP) }
}
