// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionTask, TaskEvent, WfLogLine, WorkflowPlan } from '@shared/protocol'
import { isTaskInterruptible, isTaskLive } from './task-status'

export type TaskMap = Record<string, SessionTask>
export type WorkflowPlanMap = Record<string, WorkflowPlan>

type TaskFoldEvent = Extract<TaskEvent, { type: 'task.started' | 'task.updated' | 'task.progress' | 'task.notification' }>

const LOG_CAP = 200

function appendLogLineWhenChanged(
  prev: readonly WfLogLine[] | undefined,
  summary: string | undefined,
  at: number
): readonly WfLogLine[] | undefined {
  if (!summary) return prev
  if (prev?.length && prev[prev.length - 1]!.text === summary) return prev
  const next = [...(prev ?? []), { at, text: summary }]
  return next.length > LOG_CAP ? next.slice(next.length - LOG_CAP) : next
}

const blank = (taskId: string): SessionTask => ({ taskId, description: '', status: 'running' })

function started(e: Extract<TaskFoldEvent, { type: 'task.started' }>, turnOrdinal: number, at: number): Partial<SessionTask> {
  return {
    taskId: e.taskId,
    toolUseId: e.toolUseId,
    description: e.description,
    subagentType: e.subagentType,
    taskType: e.taskType,
    command: e.command,
    commandGloss: e.commandGloss,
    parentToolUseId: e.parentToolUseId,
    ownedBySubagent: e.ownedBySubagent,
    workflowName: e.workflowName,
    prompt: e.prompt,
    skipTranscript: e.skipTranscript,
    agentPath: e.agentPath,
    status: 'running',
    startedAt: e.startedAt ?? at,
    turnOrdinal
  }
}

function progressed(cur: SessionTask, e: Extract<TaskFoldEvent, { type: 'task.progress' }>, at: number): SessionTask {
  const logLines = appendLogLineWhenChanged(cur.logLines, e.summary, at)
  return {
    ...cur,
    description: e.description,
    usage: e.usage,
    progressAt: at,
    ...(e.subagentType ? { subagentType: e.subagentType } : {}),
    ...(e.model ? { model: e.model } : {}),
    ...(e.lastToolName ? { lastToolName: e.lastToolName } : {}),
    ...(e.summary ? { summary: e.summary } : {}),
    ...(logLines !== undefined ? { logLines } : {}),
    ...(e.workflowAgents !== undefined ? { workflowAgents: e.workflowAgents } : {})
  }
}

function notified(cur: SessionTask, e: Extract<TaskFoldEvent, { type: 'task.notification' }>): SessionTask {
  return {
    ...cur,
    status: e.status,
    summary: e.summary,
    outputFile: e.outputFile,
    ...(e.toolUseId ? { toolUseId: e.toolUseId } : {}),
    ...(e.usage ? { usage: e.usage } : {}),
    ...(e.skipTranscript !== undefined ? { skipTranscript: e.skipTranscript } : {})
  }
}

export function foldTaskEvent(tasks: TaskMap | undefined, e: TaskFoldEvent, turnOrdinal: number, at: number): TaskMap {
  const cur = tasks?.[e.taskId] ?? blank(e.taskId)
  let next: SessionTask
  switch (e.type) {
    case 'task.started':
      next = { ...cur, ...started(e, turnOrdinal, at) }
      break
    case 'task.updated':
      next = { ...cur, ...e.patch }
      break
    case 'task.progress':
      next = progressed(cur, e, at)
      break
    case 'task.notification':
      next = notified(cur, e)
      break
  }
  return { ...tasks, [e.taskId]: { ...next, updatedAt: at } }
}

export function foldWorkflowPlan(
  plans: WorkflowPlanMap | undefined,
  e: Extract<TaskEvent, { type: 'workflow.plan' }>
): WorkflowPlanMap {
  const plan: WorkflowPlan = {
    toolUseId: e.toolUseId,
    phases: e.phases,
    declared: e.declared,
    ...(e.name !== undefined ? { name: e.name } : {}),
    ...(e.description !== undefined ? { description: e.description } : {}),
    ...(e.script !== undefined ? { script: e.script } : {})
  }
  return { ...plans, [e.toolUseId]: plan }
}

const stoppedByUser = (at: number) =>
  ({ status: 'stopped', endTime: at, updatedAt: at }) satisfies Partial<SessionTask>

export function markTaskStopped(tasks: TaskMap | undefined, taskId: string, at: number): TaskMap | undefined {
  const t = tasks?.[taskId]
  if (!t || !isTaskLive(t)) return undefined
  return { ...tasks, [taskId]: { ...t, ...stoppedByUser(at) } }
}

export function stopTasksOnInterrupt(tasks: TaskMap | undefined, at: number): TaskMap | undefined {
  if (!tasks || !Object.values(tasks).some(isTaskInterruptible)) return undefined
  const stop = stoppedByUser(at)
  return Object.fromEntries(Object.entries(tasks).map(([id, t]) => [id, isTaskInterruptible(t) ? { ...t, ...stop } : t]))
}

export function findTask(tasks: TaskMap | undefined, ref: string): SessionTask | undefined {
  return Object.values(tasks ?? {}).find((t) => t.toolUseId === ref) ?? tasks?.[ref]
}

export function planFor(plans: WorkflowPlanMap | undefined, ref: string, task: SessionTask | undefined): WorkflowPlan | undefined {
  return plans?.[task?.toolUseId ?? ref] ?? plans?.[ref]
}

export const isUserTurnStart = (item: { role: string }): boolean => item.role === 'user'

const turnCounts = new WeakMap<readonly { role: string }[], number>()

export function userTurnCount(items: readonly { role: string }[] | undefined): number {
  if (!items) return 0
  let n = turnCounts.get(items)
  if (n !== undefined) return n
  n = 0
  for (const it of items) if (isUserTurnStart(it)) n++
  turnCounts.set(items, n)
  return n
}
