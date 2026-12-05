// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RunNowResult, RunWhy, ScheduledRun, ScheduledTask, ScheduleId } from '@shared/protocol'
import type { RunSession } from '../ports'
import type { EngineHolds } from './engine-holds'
import { errorWhy, newRun } from './run-log'
import type { FireContext, FireSlot } from './schedule-types'

const RUNS_KEPT = 10
const PREVIOUS_STILL_RUNNING: RunWhy = { kind: 'previous-still-running' }

export class TaskFirer {
  public constructor(
    private readonly ctx: FireContext,
    private readonly holds: EngineHolds
  ) {}

  public async fireSlot(task: ScheduledTask, slot: FireSlot): Promise<boolean> {
    if (this.previousRunGoing(task)) {
      this.ctx.book.logRun(task.id, { ...newRun(this.ctx, slot, 'skipped'), why: PREVIOUS_STILL_RUNNING })
      return false
    }
    return (await this.start(task, slot)).started
  }

  public async runNow(task: ScheduledTask): Promise<RunNowResult> {
    if (this.previousRunGoing(task)) return { started: false, why: PREVIOUS_STILL_RUNNING }
    return this.start(task, { scheduledFor: this.ctx.now(), reason: 'run-now' })
  }

  public archiveRuns(taskId: ScheduleId): void {
    const older = this.ctx.launcher
      .runSessions(taskId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(1)
    for (const s of older) if (!s.continued && !s.archived) this.ctx.launcher.archiveRun(s.id)
  }

  private previousRunGoing(task: ScheduledTask): boolean {
    const going = task.runs.find((r) => r.outcome === 'running')
    if (!going) return false
    if (going.sessionId === undefined || this.ctx.launcher.turnRunning(going.sessionId)) return true
    this.ctx.book.settleRun(task.id, going.id, { outcome: 'done', endedAt: this.ctx.now() })
    return false
  }

  private async start(task: ScheduledTask, slot: FireSlot): Promise<RunNowResult> {
    const why = this.cannotStart(task, slot)
    if (why) {
      this.ctx.book.logRun(task.id, { ...newRun(this.ctx, slot, 'not-started'), why })
      return { started: false, why }
    }
    const run = newRun(this.ctx, slot, 'running')
    this.ctx.book.logRun(task.id, run)
    const result = await this.launch(task, run)
    if (result.started) await this.retain(task.id)
    return result
  }

  private cannotStart(task: ScheduledTask, slot: FireSlot): RunWhy | null {
    const held = slot.reason !== 'run-now' && task.engine ? this.holds.heldFor(task.engine) : undefined
    return held ?? this.ctx.launcher.preflight(task)
  }

  private async launch(task: ScheduledTask, run: ScheduledRun): Promise<RunNowResult> {
    try {
      const sessionId = await this.ctx.launcher.launchTask(task, run)
      this.ctx.book.patchRun(task.id, run.id, { sessionId })
      return { started: true, sessionId }
    } catch (error) {
      const why = errorWhy(error)
      this.ctx.book.settleRun(task.id, run.id, { outcome: 'failed', why, endedAt: this.ctx.now() })
      return { started: false, why }
    }
  }

  private async retain(taskId: ScheduleId): Promise<void> {
    const stale = this.ctx.launcher
      .runSessions(taskId)
      .filter((s) => !s.continued && !s.archived)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(RUNS_KEPT)
    const logged = new Set(this.ctx.book.get(taskId)?.runs.map((r) => r.id))
    try {
      for (const s of stale) await this.retire(taskId, s, logged.has(s.runId))
    } catch {
    }
  }

  private async retire(taskId: ScheduleId, session: RunSession, logged: boolean): Promise<void> {
    if (!logged) return this.ctx.launcher.archiveRun(session.id)
    const { removed, reply } = await this.ctx.launcher.retireRun(session.id)
    if (removed && reply !== undefined) this.ctx.book.patchRun(taskId, session.runId, { reply })
  }
}
