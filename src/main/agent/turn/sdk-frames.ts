// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionAutoDenial } from '@shared/protocol'
import type { SdkMessage } from '../messages'

export interface CompactBoundaryMsg {
  uuid?: string
  compact_metadata?: { trigger?: 'manual' | 'auto'; pre_tokens?: number; post_tokens?: number }
}
export interface StatusMsg {
  status?: 'compacting' | 'requesting' | null
  compact_result?: 'success' | 'failed'
  compact_error?: string
}

export interface PermissionDeniedMsg {
  tool_name: string
  tool_use_id: string
  agent_id?: string
  decision_reason_type?: string
  decision_reason?: string
  message: string
}

export function autoDenial(m: PermissionDeniedMsg): PermissionAutoDenial {
  return {
    toolName: m.tool_name,
    toolUseId: m.tool_use_id,
    message: m.message,
    ...(m.decision_reason_type !== undefined ? { reasonType: m.decision_reason_type } : {}),
    ...(m.decision_reason !== undefined ? { reason: m.decision_reason } : {}),
    ...(m.agent_id !== undefined ? { agentId: m.agent_id } : {})
  }
}

interface TaskUsageWire {
  total_tokens: number
  tool_uses: number
  duration_ms: number
}
export interface TaskStartedMsg {
  subtype: 'task_started'
  task_id: string
  tool_use_id?: string
  description: string
  subagent_type?: string
  task_type?: string
  workflow_name?: string
  prompt?: string
  skip_transcript?: boolean
  owned_by_subagent?: boolean
}
export interface TaskUpdatedMsg {
  subtype: 'task_updated'
  task_id: string
  patch: {
    status?: 'pending' | 'running' | 'completed' | 'failed' | 'killed' | 'paused'
    description?: string
    end_time?: number
    total_paused_ms?: number
    error?: string
    is_backgrounded?: boolean
  }
}
export interface WorkflowProgressEntryWire {
  type: string
  index?: number
  title?: string
  label?: string
  phaseIndex?: number
  phaseTitle?: string
  agentId?: string
  model?: string
  state?: string
  queuedAt?: number
  startedAt?: number
  error?: string
  skipped?: boolean
  promptPreview?: string
  tokens?: number
  toolCalls?: number
  durationMs?: number
  resultPreview?: string
  cached?: boolean
}
export interface TaskProgressMsg {
  subtype: 'task_progress'
  task_id: string
  tool_use_id?: string
  description: string
  subagent_type?: string
  usage: TaskUsageWire
  last_tool_name?: string
  summary?: string
  workflow_progress?: WorkflowProgressEntryWire[]
}
export interface TaskNotificationMsg {
  subtype: 'task_notification'
  task_id: string
  tool_use_id?: string
  status: 'completed' | 'failed' | 'stopped'
  output_file: string
  summary: string
  usage?: TaskUsageWire
  skip_transcript?: boolean
}
export interface BackgroundTasksChangedMsg {
  subtype: 'background_tasks_changed'
  tasks: Array<{
    task_id: string
    task_type?: string
    description?: string
  }>
}
export type TaskFrameMsg = TaskStartedMsg | TaskUpdatedMsg | TaskProgressMsg | TaskNotificationMsg | BackgroundTasksChangedMsg

const TASK_FRAME_SUBTYPES: ReadonlySet<string> = new Set<TaskFrameMsg['subtype']>([
  'task_started',
  'task_updated',
  'task_progress',
  'task_notification',
  'background_tasks_changed'
])

export function asTaskFrame(msg: SdkMessage): TaskFrameMsg | undefined {
  if (msg.type !== 'system' || !TASK_FRAME_SUBTYPES.has(msg.subtype ?? '')) return undefined
  return msg as unknown as TaskFrameMsg
}

export const isTerminalTaskStatus = (status: TaskUpdatedMsg['patch']['status']): boolean =>
  status === 'completed' || status === 'failed' || status === 'killed'
