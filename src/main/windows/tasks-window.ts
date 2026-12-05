// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  TASKS_WINDOW_EVENT_TYPES,
  type AgentEvent,
  type TasksWindowEvent,
  type TasksWindowSeed,
  type ToolScope
} from '@shared/protocol'
import type { ToolWindowRegistry } from './tool-windows'
import { isSameToolScope } from './tool-windows'

type TasksRegistry = Pick<ToolWindowRegistry, 'pushTo' | 'getToolWindows' | 'placeTool'>

const FORWARDED: ReadonlySet<AgentEvent['type']> = new Set(TASKS_WINDOW_EVENT_TYPES)

const isTasksWindowEvent = (e: AgentEvent): e is TasksWindowEvent => FORWARDED.has(e.type)

const sessionScope = (sessionId: string): ToolScope => ({ kind: 'session', sessionId })

export function pushToTasksWindow(registry: TasksRegistry, e: AgentEvent): void {
  if (!isTasksWindowEvent(e)) return
  registry.pushTo('tasks', sessionScope(e.sessionId), { tool: 'tasks', kind: 'event', event: e })
}

export function openTaskInWindow(registry: TasksRegistry, sessionId: string, taskId: string): boolean {
  const scope = sessionScope(sessionId)
  if (!registry.getToolWindows().some((w) => w.tool === 'tasks' && isSameToolScope(w.scope, scope))) return false
  registry.placeTool('tasks', scope, 'window')
  registry.pushTo('tasks', scope, { tool: 'tasks', kind: 'open', sessionId, taskId })
  return true
}

export function seedTasksWindow(registry: TasksRegistry, sessionId: string, seed: TasksWindowSeed): void {
  registry.pushTo('tasks', sessionScope(sessionId), { tool: 'tasks', kind: 'seed', sessionId, seed })
}
