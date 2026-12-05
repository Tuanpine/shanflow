// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AgentEngine,
  FireReason,
  RunWhy,
  ScheduledTask,
  ScheduleTarget,
  ScheduleView
} from '@shared/protocol'
import type { ScheduleLauncher, ScheduleNotifier, ScheduleStore } from '../ports'
import type { ScheduleBook } from './schedule-book'

export type SaveSource = 'user' | 'agent' | 'loop'

export type FireMode = 'normal' | 'catch-up'

export interface TurnFacts {
  engine: AgentEngine
  outcome: 'done' | 'stopped' | 'failed'
  why?: RunWhy | undefined
  gist?: string | undefined
  runs: readonly string[]
}

export type ScheduleErrorCode = 'invalid' | 'not-found' | 'bypass-session'

export class ScheduleError extends Error {
  public constructor(
    message: string,
    public readonly code: ScheduleErrorCode
  ) {
    super(message)
    this.name = 'ScheduleError'
  }
}

export interface ScheduleServiceDeps {
  store: ScheduleStore
  launcher: ScheduleLauncher
  notifier: ScheduleNotifier
  emit: (schedules: ScheduleView[]) => void
  now?: () => number
  newId?: () => string
}

export interface SavePlan {
  task: ScheduledTask
  before?: ScheduledTask | undefined
  bypassDropped: boolean
}

export interface FireSlot {
  scheduledFor: number
  reason: FireReason
  attended?: true | undefined
}

export interface FireContext {
  book: ScheduleBook
  launcher: ScheduleLauncher
  now: () => number
  newId: () => string
}

export type RepeatTask = ScheduledTask & { target: Extract<ScheduleTarget, { kind: 'session' }> }

export const isRepeat = (task: ScheduledTask): task is RepeatTask => task.target.kind === 'session'
