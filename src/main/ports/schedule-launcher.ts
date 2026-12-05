// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AgentEngine,
  PermissionMode,
  ProjectId,
  RunWhy,
  ScheduledRun,
  ScheduledTask,
  ScheduleNote,
  SessionId,
  ThinkingMode
} from '@shared/protocol'

export type RepeatSessionState = 'idle' | 'busy' | 'archived' | 'gone' | 'bypass'

export interface RunSession {
  id: SessionId
  runId: string
  createdAt: number
  archived: boolean
  continued: boolean
}

export interface ProjectDefaults {
  name: string
  engine: AgentEngine
  model: string
  effort: ThinkingMode
  permissionMode: PermissionMode
}

export interface RepeatSessionInfo {
  projectId: ProjectId
  title: string
  engine: AgentEngine
  model: string
  permissionMode: PermissionMode
}

export interface ScheduleLauncher {
  preflight(task: ScheduledTask): RunWhy | null
  turnRunning(sessionId: string): boolean
  sessionState(sessionId: string): RepeatSessionState
  launchTask(task: ScheduledTask, run: ScheduledRun): Promise<SessionId>
  fireRepeat(task: ScheduledTask, run: ScheduledRun, attended?: boolean): Promise<void>
  retireRun(sessionId: string): Promise<{ removed: boolean; reply?: string | undefined }>
  archiveRun(sessionId: string): void
  runSessions(taskId: string): RunSession[]
  note(sessionId: string, note: ScheduleNote): void
  projectDefaults(projectId: string, engine?: AgentEngine): ProjectDefaults | undefined
  repeatSession(sessionId: string): RepeatSessionInfo | undefined
}
