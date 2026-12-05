// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InAppPlacement, SubAgentMeta, SupportedModel, TasksWindowEvent, TasksWindowSeed } from '@shared/protocol'
import type { ThreadItem } from '../../store/types'
import { orderAgents } from '../../tasks/roster-view'
import { topLevelAgents } from '../../tasks/roster-agents'
import {
  foldTaskEvent,
  foldWorkflowPlan,
  markTaskStopped,
  findTask,
  stopTasksOnInterrupt,
  userTurnCount,
  type TaskMap,
  type WorkflowPlanMap
} from '../../tasks/task-fold'

export interface TasksWindowState {
  sessionId: string | null
  title: string
  items: ThreadItem[]
  runs: Record<string, ThreadItem[]>
  meta: Record<string, SubAgentMeta>
  tasks: TaskMap
  plans: WorkflowPlanMap
  localRunning: boolean
  models: SupportedModel[]
  stack: string[]
  back: InAppPlacement
}

export type SessionRead = Partial<Pick<TasksWindowState, 'items' | 'runs' | 'meta'>>

export type TasksWindowAction =
  | { kind: 'bind'; sessionId: string }
  | { kind: 'read'; sessionId: string; read: SessionRead }
  | { kind: 'session'; sessionId: string; title: string; running: boolean }
  | { kind: 'models'; models: SupportedModel[] }
  | { kind: 'event'; event: TasksWindowEvent; at: number }
  | { kind: 'open'; sessionId: string; taskId: string }
  | { kind: 'drill'; taskId: string }
  | { kind: 'back' }
  | { kind: 'seed'; sessionId: string; seed: TasksWindowSeed }
  | { kind: 'stopped'; taskIds: string[]; at: number }

export const EMPTY_TASKS_WINDOW: TasksWindowState = {
  sessionId: null,
  title: '',
  items: [],
  runs: {},
  meta: {},
  tasks: {},
  plans: {},
  localRunning: false,
  models: [],
  stack: [],
  back: 'dock'
}

export function openStack(s: TasksWindowState): string[] {
  const rows = topLevelAgents(s.items, s.runs, s.tasks)
  const [root, ...rest] = s.stack
  if (root === undefined) {
    const first = orderAgents(rows)[0]
    return first ? [first.taskId] : []
  }
  if (rows.some((r) => r.taskId === root)) return s.stack
  const task = findTask(s.tasks, root)
  return task ? [task.taskId, ...rest] : s.stack
}

function mergeTasks(seed: TaskMap, own: TaskMap): TaskMap {
  const merged: TaskMap = { ...seed, ...own }
  for (const [id, t] of Object.entries(own)) {
    const base = seed[id]
    if (!base || t.startedAt !== undefined) continue
    const learned = Object.fromEntries(Object.entries(t).filter(([, v]) => v !== undefined && v !== ''))
    const log = base.logLines ?? []
    const last = log[log.length - 1]?.at ?? -Infinity
    const newer = (t.logLines ?? []).filter((l) => l.at > last)
    merged[id] = {
      ...base,
      ...learned,
      status: t.status === 'running' ? base.status : t.status,
      ...(log.length || newer.length ? { logLines: [...log, ...newer] } : {})
    }
  }
  return merged
}

function onEvent(s: TasksWindowState, e: TasksWindowEvent, at: number): TasksWindowState {
  switch (e.type) {
    case 'task.started':
    case 'task.updated':
    case 'task.progress':
    case 'task.notification':
      return { ...s, tasks: foldTaskEvent(s.tasks, e, userTurnCount(s.items), at) }
    case 'workflow.plan':
      return { ...s, plans: foldWorkflowPlan(s.plans, e) }
    case 'turn.started':
      return { ...s, localRunning: true }
    case 'turn.interrupted':
      return { ...s, localRunning: false, tasks: stopTasksOnInterrupt(s.tasks, at) ?? s.tasks }
    case 'turn.completed':
    case 'turn.error':
      return { ...s, localRunning: false }
    case 'subagent.text':
      return s
  }
}

function isForAnotherSession(s: TasksWindowState, a: TasksWindowAction): boolean {
  if (a.kind === 'event') return a.event.sessionId !== s.sessionId
  return 'sessionId' in a && a.kind !== 'bind' && a.sessionId !== s.sessionId
}

export function tasksWindowReducer(s: TasksWindowState, a: TasksWindowAction): TasksWindowState {
  if (isForAnotherSession(s, a)) return s
  switch (a.kind) {
    case 'bind':
      return a.sessionId === s.sessionId ? s : { ...EMPTY_TASKS_WINDOW, models: s.models, back: s.back, sessionId: a.sessionId }
    case 'read':
      return { ...s, ...a.read }
    case 'session':
      return { ...s, title: a.title, localRunning: a.running }
    case 'models':
      return { ...s, models: a.models }
    case 'event':
      return onEvent(s, a.event, a.at)
    case 'open':
      return { ...s, stack: [a.taskId] }
    case 'drill':
      return { ...s, stack: [...openStack(s), a.taskId] }
    case 'back':
      return { ...s, stack: s.stack.slice(0, -1) }
    case 'seed':
      return {
        ...s,
        tasks: mergeTasks(a.seed.tasks, s.tasks),
        plans: { ...a.seed.plans, ...s.plans },
        stack: s.stack.length ? s.stack : a.seed.stack,
        back: a.seed.back
      }
    case 'stopped':
      return { ...s, tasks: a.taskIds.reduce((t, id) => markTaskStopped(t, id, a.at) ?? t, s.tasks) }
  }
}
