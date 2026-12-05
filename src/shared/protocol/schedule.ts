// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProjectId, SessionId } from './brand'
import type { AgentEngine, BaseEvent } from './domain'
import type { PermissionMode, ThinkingMode } from './models'

export type ScheduleId = string

export type ScheduleWhen =
  | { kind: 'cron'; expr: string }
  | { kind: 'biweekly'; expr: string; from: number }
  | { kind: 'every'; minutes: number }
  | { kind: 'once'; at: number }

export type ScheduleTarget = { kind: 'new-session'; worktree: boolean } | { kind: 'session'; sessionId: SessionId }

export type FireReason = 'scheduled' | 'catch-up' | 'run-now'

export type RunOutcome = 'running' | 'done' | 'failed' | 'stopped' | 'skipped' | 'not-started'

export type RunWhy =
  | { kind: 'previous-still-running' }
  | { kind: 'signed-out'; engine: AgentEngine }
  | { kind: 'usage-limit'; engine: AgentEngine; resetsAt?: number | undefined }
  | { kind: 'engine-unavailable'; engine: AgentEngine }
  | { kind: 'model-unavailable'; model: string }
  | { kind: 'folder-missing'; path: string }
  | { kind: 'bypass-not-allowed' }
  | { kind: 'app-quit' }
  | { kind: 'error'; message: string }

export interface ScheduledRun {
  id: string
  scheduledFor: number
  firedAt: number
  reason: FireReason
  sessionId?: SessionId | undefined
  outcome: RunOutcome
  why?: RunWhy | undefined
  endedAt?: number | undefined
  gist?: string | undefined
  reply?: string | undefined
}

export interface ScheduledTask {
  id: ScheduleId
  projectId: ProjectId
  name: string
  prompt: string
  when: ScheduleWhen
  target: ScheduleTarget
  engine?: AgentEngine | undefined
  model?: string | undefined
  effort?: ThinkingMode | undefined
  permissionMode?: PermissionMode | undefined
  enabled: boolean
  lastEditedBy: 'user' | 'agent'
  createdAt: number
  enabledAt: number
  lastScheduledFor?: number | undefined
  expiresAt?: number | undefined
  notifiedWhy?: RunWhy['kind'] | undefined
  runs: ScheduledRun[]
}

export interface FrequencyText {
  summary: string
  perDay?: number | undefined
  next: number[]
}

export interface ScheduleView extends ScheduledTask {
  nextFireAt: number | null
  frequency: FrequencyText
  running: boolean
  held?: RunWhy | undefined
}

export interface ScheduleDraft {
  id?: ScheduleId | undefined
  projectId: ProjectId
  name: string
  prompt: string
  when: ScheduleWhen
  target: ScheduleTarget
  engine?: AgentEngine | undefined
  model?: string | undefined
  effort?: ThinkingMode | undefined
  permissionMode?: PermissionMode | undefined
}

export type ScheduleAction = 'create' | 'update' | 'delete' | 'repeat'

export interface ScheduleFacts {
  name: string
  prompt: string
  when: ScheduleWhen
  frequency: FrequencyText
  projectName: string
  engine: AgentEngine
  model?: string | undefined
  permissionMode: PermissionMode
  endsAt?: number | undefined
}

export interface ScheduleProposal {
  action: ScheduleAction
  after: ScheduleFacts
  before?: ScheduleFacts | undefined
  bypassDropped?: boolean | undefined
  paused?: boolean | undefined
  draft: ScheduleDraft
}

export type ScheduleAnswer =
  | { answer: 'approve'; permissionMode?: PermissionMode | undefined }
  | { answer: 'reject' }
  | { answer: 'edit' }

export type RunNowResult = { started: true; sessionId?: SessionId | undefined } | { started: false; why: RunWhy }

export type ExpiredCard = 'permission' | 'send' | 'start' | 'elicitation' | 'question' | 'schedule'

export type ScheduleNote =
  | {
      kind: 'card'
      action: ScheduleAction
      outcome: 'accepted' | 'declined' | 'no-answer' | 'edit'
      name: string
      summary?: string | undefined
      firstAt?: number | undefined
      taskId?: ScheduleId | undefined
    }
  | { kind: 'repeating'; taskId: ScheduleId; summary: string; prompt: string; roundedFrom?: number | undefined }
  | { kind: 'loop-usage' }
  | { kind: 'repeat-ended'; why: 'expired' | 'archived' | 'bypass' | 'agent'; prompt: string; when: ScheduleWhen }
  | { kind: 'repeat-refused'; prompt: string; when: ScheduleWhen }
  | { kind: 'expired'; card: ExpiredCard; label: string; immediate?: boolean | undefined }

export interface ScheduledRunLink {
  taskId: ScheduleId
  runId: string
  continued?: true | undefined
}

export interface ScheduleApi {
  listSchedules(): Promise<ScheduleView[]>
  saveSchedule(draft: ScheduleDraft): Promise<ScheduleView>
  deleteSchedule(id: ScheduleId): Promise<void>
  setScheduleEnabled(id: ScheduleId, enabled: boolean): Promise<void>
  runScheduleNow(id: ScheduleId): Promise<RunNowResult>
  answerScheduleProposal(requestId: string, answer: ScheduleAnswer): Promise<void>
}

export type ScheduleEvent =
  | { type: 'schedules.changed'; schedules: ScheduleView[] }
  | (BaseEvent & { type: 'schedule.proposed'; requestId: string; proposal: ScheduleProposal })
  | (BaseEvent & { type: 'schedule.decided'; requestId: string })
