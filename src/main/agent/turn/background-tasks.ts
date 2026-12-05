// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SdkMessage } from '../messages'
import type { StartTurnParams } from '../types'
import { asTaskFrame, isTerminalTaskStatus } from './sdk-frames'

export class BackgroundTaskTracker {
  private readonly live = new Set<string>()

  public observe(msg: SdkMessage): void {
    const frame = asTaskFrame(msg)
    switch (frame?.subtype) {
      case 'background_tasks_changed':
        for (const t of frame.tasks) this.live.add(t.task_id)
        return
      case 'task_started':
        this.live.add(frame.task_id)
        return
      case 'task_updated':
        if (isTerminalTaskStatus(frame.patch?.status)) this.live.delete(frame.task_id)
        return
      case 'task_notification':
        this.live.delete(frame.task_id)
        return
    }
  }

  public ids(): string[] {
    return [...this.live]
  }

  public get size(): number {
    return this.live.size
  }

  public settleAsFailed(emit: StartTurnParams['emit'], sessionId: string, endTime: number): void {
    for (const taskId of this.live) emit({ type: 'task.updated', sessionId, taskId, patch: { status: 'failed', endTime } })
    this.live.clear()
  }
}

export interface StopTaskHandle {
  stopTask?(taskId: string): Promise<void>
}

export async function stopBackgroundTasks(
  handle: StopTaskHandle | undefined,
  ids: string[],
  log: { info(msg: string): void; warn(msg: string): void }
): Promise<number> {
  if (!ids.length) return 0
  if (!handle?.stopTask) {
    log.info(`stopTask absent (older binary) — ${ids.length} background task(s) left running`)
    return 0
  }
  await Promise.all(
    ids.map(async (id) => {
      try {
        await handle.stopTask?.(id)
      } catch (e) {
        log.warn(`stopTask(${id.slice(0, 8)}) rejected (already finished?): ${e instanceof Error ? e.message : String(e)}`)
      }
    })
  )
  log.info(`Stop → stopTask issued for ${ids.length} background task(s)`)
  return ids.length
}
