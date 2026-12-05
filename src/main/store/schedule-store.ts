// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduledTask, ScheduleId } from '@shared/protocol'
import type { ScheduleStore } from '../ports/schedule-store'
import { atomicWriteSync, loadJsonFileSync } from '../platform/atomic-write'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isWhen(when: unknown): boolean {
  if (!isObject(when)) return false
  if (when.kind === 'cron') return typeof when.expr === 'string'
  if (when.kind === 'biweekly') return typeof when.expr === 'string' && typeof when.from === 'number'
  if (when.kind === 'every') return typeof when.minutes === 'number'
  return when.kind === 'once' && typeof when.at === 'number'
}

function isTarget(target: unknown): boolean {
  if (!isObject(target)) return false
  return target.kind === 'new-session' || (target.kind === 'session' && typeof target.sessionId === 'string')
}

function isTask(value: unknown): value is ScheduledTask {
  if (!isObject(value)) return false
  const { id, projectId, prompt, when, target } = value
  const ids = typeof id === 'string' && typeof projectId === 'string'
  return ids && typeof prompt === 'string' && isWhen(when) && isTarget(target)
}

export class ScheduleJsonStore implements ScheduleStore {
  private tasks: ScheduledTask[]

  public constructor(private readonly file: string) {
    this.tasks = this.load()
  }

  public list(): ScheduledTask[] {
    return [...this.tasks]
  }

  public get(id: ScheduleId): ScheduledTask | undefined {
    return this.tasks.find((t) => t.id === id)
  }

  public put(task: ScheduledTask): void {
    const i = this.tasks.findIndex((t) => t.id === task.id)
    if (i >= 0) this.tasks[i] = task
    else this.tasks.push(task)
    this.save()
  }

  public delete(id: ScheduleId): void {
    const kept = this.tasks.filter((t) => t.id !== id)
    if (kept.length === this.tasks.length) return
    this.tasks = kept
    this.save()
  }

  private load(): ScheduledTask[] {
    const loaded = loadJsonFileSync<unknown>(this.file)
    if (!loaded.present || !Array.isArray(loaded.value)) return []
    return loaded.value.filter(isTask).map((t) => ({ ...t, runs: Array.isArray(t.runs) ? t.runs : [] }))
  }

  private save(): void {
    atomicWriteSync(this.file, JSON.stringify(this.tasks, null, 2))
  }
}
