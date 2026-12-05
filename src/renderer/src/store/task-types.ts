// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type { WfLogLine, WorkflowPlan, TaskOrigin, SessionTask } from '@shared/protocol'

export interface TurnChangesScope {
  sessionId: string
  paths: string[]
  files: number
  additions: number
  deletions: number
  checkpointUuid?: string | undefined
}
