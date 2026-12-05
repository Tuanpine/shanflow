// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from './agent-event'
import type { TaskStatus, TaskType, TaskUsage, WorkflowAgentProgress } from './history'
import type { ModelId } from './models'
import type { InAppPlacement } from './tool-windows'

export interface WfLogLine {
  at: number
  text: string
}

export interface WorkflowPlan {
  toolUseId: string
  name?: string | undefined
  description?: string | undefined
  phases: string[]
  declared: boolean
  script?: string | undefined
}

export interface TaskOrigin {
  subagentType?: string | undefined
  taskType?: TaskType | undefined
  command?: string | undefined
  parentToolUseId?: string | undefined
  ownedBySubagent?: boolean | undefined
  commandGloss?: string | undefined
  workflowName?: string | undefined
  prompt?: string | undefined
  skipTranscript?: boolean | undefined
  agentPath?: string | undefined
}

export interface TaskOutputTail {
  output: string
  totalBytes: number
  truncated: boolean
}

export interface SessionTask extends TaskOrigin {
  taskId: string
  toolUseId?: string | undefined
  description: string
  status: TaskStatus
  isBackgrounded?: boolean | undefined
  model?: ModelId | undefined
  error?: string | undefined
  usage?: TaskUsage | undefined
  startedAt?: number | undefined
  turnOrdinal?: number | undefined
  progressAt?: number | undefined
  updatedAt?: number | undefined
  lastToolName?: string | undefined
  summary?: string | undefined
  logLines?: readonly WfLogLine[] | undefined
  workflowAgents?: readonly WorkflowAgentProgress[] | undefined
  outputFile?: string | undefined
  endTime?: number | undefined
  totalPausedMs?: number | undefined
}

export const TASKS_WINDOW_EVENT_TYPES = [
  'task.started',
  'task.updated',
  'task.progress',
  'task.notification',
  'workflow.plan',
  'subagent.text',
  'turn.started',
  'turn.completed',
  'turn.interrupted',
  'turn.error'
] as const satisfies readonly AgentEvent['type'][]

export type TasksWindowEvent = Extract<AgentEvent, { type: (typeof TASKS_WINDOW_EVENT_TYPES)[number] }>

export interface TasksWindowSeed {
  tasks: Record<string, SessionTask>
  plans: Record<string, WorkflowPlan>
  stack: string[]
  back: InAppPlacement
}

export type TasksWindowPush =
  | { tool: 'tasks'; kind: 'event'; event: TasksWindowEvent }
  | { tool: 'tasks'; kind: 'open'; sessionId: string; taskId: string }
  | { tool: 'tasks'; kind: 'seed'; sessionId: string; seed: TasksWindowSeed }

export interface TasksWindowApi {
  openTaskInWindow(sessionId: string, taskId: string): Promise<boolean>
  seedTasksWindow(sessionId: string, seed: TasksWindowSeed): Promise<void>
}
