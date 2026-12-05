// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduledTask, ScheduleId } from '@shared/protocol'

export interface ScheduleStore {
  list(): ScheduledTask[]
  get(id: ScheduleId): ScheduledTask | undefined
  put(task: ScheduledTask): void
  delete(id: ScheduleId): void
}
