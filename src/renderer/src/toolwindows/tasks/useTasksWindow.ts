// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useReducer, useRef, type Dispatch } from 'react'
import type { HistoryItem, TasksWindowEvent } from '@shared/protocol'
import type { ThreadItem } from '../../store/types'
import { historyToThreadItems } from '../../thread/history-items'
import { useToolPush } from '../toolPush'
import {
  EMPTY_TASKS_WINDOW,
  tasksWindowReducer,
  type SessionRead,
  type TasksWindowAction,
  type TasksWindowState
} from './tasksWindowState'
import { logFailedCall } from './windowLog'

const READ_SOON_MS = 300
const STEPS_EVERY_MS = 2000

const threadItems = (history: HistoryItem[]): ThreadItem[] => historyToThreadItems(history, (_, i) => `t${i}`)

const runItems = (runs: Record<string, HistoryItem[]>): Record<string, ThreadItem[]> =>
  Object.fromEntries(Object.entries(runs).map(([id, run]) => [id, historyToThreadItems(run, (_, i) => `${id}#${i}`)]))

async function readSession(sessionId: string, dispatch: Dispatch<TasksWindowAction>): Promise<void> {
  const [page, runs, meta] = await Promise.all([
    window.api.getHistory(sessionId).catch(logFailedCall('getHistory')),
    window.api.getSubAgentRuns(sessionId).catch(logFailedCall('getSubAgentRuns')),
    window.api.getSubAgentMeta(sessionId).catch(logFailedCall('getSubAgentMeta'))
  ])
  if (!page) return
  const read: SessionRead = { items: threadItems(page.items), ...(runs ? { runs: runItems(runs) } : {}), ...(meta ? { meta } : {}) }
  dispatch({ kind: 'read', sessionId, read })
}

async function readRuns(sessionId: string, dispatch: Dispatch<TasksWindowAction>): Promise<void> {
  const runs = await window.api.getSubAgentRuns(sessionId).catch(logFailedCall('getSubAgentRuns'))
  if (runs) dispatch({ kind: 'read', sessionId, read: { runs: runItems(runs) } })
}

async function readTitle(sessionId: string, dispatch: Dispatch<TasksWindowAction>): Promise<void> {
  const sessions = await window.api.listSessions().catch(logFailedCall('listSessions'))
  const session = sessions?.find((s) => s.id === sessionId)
  if (session) dispatch({ kind: 'session', sessionId, title: session.title, running: session.status === 'running' })
}

function useLater(): (key: 'all' | 'steps', ms: number, run: () => void) => void {
  const timers = useRef<Record<'all' | 'steps', number | undefined>>({ all: undefined, steps: undefined })
  useEffect(() => () => Object.values(timers.current).forEach((t) => window.clearTimeout(t)), [])
  return useCallback((key, ms, run) => {
    if (timers.current[key] !== undefined) return
    timers.current[key] = window.setTimeout(() => {
      timers.current[key] = undefined
      run()
    }, ms)
  }, [])
}

const isProgress = (e: TasksWindowEvent): boolean => e.type === 'task.progress' || e.type === 'subagent.text'

export function useTasksWindow(): [TasksWindowState, Dispatch<TasksWindowAction>] {
  const [state, dispatch] = useReducer(tasksWindowReducer, EMPTY_TASKS_WINDOW)
  const later = useLater()

  useEffect(() => {
    void window.api.getSupportedModels().then((models) => dispatch({ kind: 'models', models }), logFailedCall('getSupportedModels'))
  }, [])

  useToolPush((push) => {
    if (push.kind === 'bound') {
      if (push.scope.kind !== 'session') return
      const sid = push.scope.sessionId
      dispatch({ kind: 'bind', sessionId: sid })
      void readSession(sid, dispatch)
      void readTitle(sid, dispatch)
      return
    }
    if (push.tool !== 'tasks') return
    if (push.kind === 'open') return dispatch({ kind: 'open', sessionId: push.sessionId, taskId: push.taskId })
    if (push.kind === 'seed') return dispatch({ kind: 'seed', sessionId: push.sessionId, seed: push.seed })
    const e = push.event
    dispatch({ kind: 'event', event: e, at: Date.now() })
    if (isProgress(e)) later('steps', STEPS_EVERY_MS, () => void readRuns(e.sessionId, dispatch))
    else later('all', READ_SOON_MS, () => void readSession(e.sessionId, dispatch))
  })

  useEffect(() => {
    document.title = state.title ? `Background tasks — ${state.title}` : 'Background tasks'
  }, [state.title])

  return [state, dispatch]
}
