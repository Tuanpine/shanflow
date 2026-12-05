// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduledRun, ScheduledTask } from '@shared/protocol'

export interface ScheduleNotifier {
  runProblem(task: ScheduledTask, run: ScheduledRun): void
}
