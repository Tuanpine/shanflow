// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { SubAgentMeta } from '@shared/protocol'
import { useStore, type ThreadItem } from '../../store'
import { turnRunning } from '../../store/session-status'
import { isCmdOrCtrl } from '../lib/keyboard'
import { renderItems, subAgentParentId } from '../thread'
import { ThreadEngineContext, useSessionEngine } from '../thread/thread-engine'
import { TasksHeadControls } from './BgTasksList'
import { isRunCard } from '../../tasks/task-transcript'
import { effortTarget, redirectPrefill, taskLive, type TaskSessionData } from '../../tasks/task-view'
import { TaskDetailView, type TaskDetailActs } from './TaskDetailView'
import { useSubAgentEffort } from './useSubAgentEffort'
import { readTaskOutput } from '../../store/slices/tasks'

const NO_ITEMS: ThreadItem[] = []
const NO_RUNS: Record<string, ThreadItem[]> = {}
const NO_META: Record<string, SubAgentMeta> = {}

const detailByThread = new WeakMap<ThreadItem[], ThreadItem[]>()

export function detailItems(thread: ThreadItem[] | undefined): ThreadItem[] {
  if (!thread) return NO_ITEMS
  let detail = detailByThread.get(thread)
  if (!detail) {
    detail = thread.filter(
      (i) => i.role === 'user' || (i.role === 'action' && isRunCard(i.card)) || subAgentParentId(i) !== undefined
    )
    detailByThread.set(thread, detail)
  }
  return detail
}

function useRuns(thread: ThreadItem[], sidecarRuns: Record<string, ThreadItem[]>): Record<string, ThreadItem[]> {
  return useMemo(() => {
    const live: Record<string, ThreadItem[]> = {}
    for (const it of thread) {
      const pid = subAgentParentId(it)
      if (!pid) continue
      const run = live[pid]
      if (run) run.push(it)
      else live[pid] = [it]
    }
    return Object.keys(live).length ? { ...sidecarRuns, ...live } : sidecarRuns
  }, [thread, sidecarRuns])
}

export function BgTaskDetail() {
  const activeId = useStore((s) => s.activeId)
  const stack = useStore((s) => s.agentStack)
  const supportedModels = useStore((s) => s.supportedModels)
  const thread = useStore(useShallow((s) => detailItems(activeId ? s.threads[activeId] : undefined)))
  const runs = useRuns(thread, useStore((s) => (activeId ? s.subAgentRuns[activeId] : undefined)) ?? NO_RUNS)
  const meta = useStore((s) => (activeId ? s.subAgentMeta[activeId] : undefined)) ?? NO_META
  const tasks = useStore((s) => (activeId ? s.tasks[activeId] : undefined))
  const localRunning = useStore((s) => turnRunning(s, activeId))
  const engine = useSessionEngine(activeId)

  const data: TaskSessionData = { thread, runs, meta, tasks }
  const live = taskLive(data, stack)
  const target = effortTarget(live)
  const effort = useSubAgentEffort(target.id, target.version)

  if (!activeId || !stack.length) return null
  const s = useStore.getState
  const acts: TaskDetailActs = {
    onBack: () => s().popAgentTo(stack.length - 2),
    onDrill: (id) => s().drillAgent(id),
    onRedirect: (task, subject) => s().requestRestore(redirectPrefill(engine, subject, task)),
    onStop: (ids) => ids.forEach((id) => void s().stopTask(activeId, id)),
    onStopAll: () => s().interrupt(activeId),
    onOutputFile: (path, e) => (isCmdOrCtrl(e) ? s().openFile : s().glanceFile)(path),
    readOutput: (taskId) => readTaskOutput(activeId, taskId)
  }
  return (
    <ThreadEngineContext.Provider value={{ sessionId: activeId, engine }}>
      <TaskDetailView
        data={data}
        stack={stack}
        supportedModels={supportedModels}
        localRunning={localRunning}
        effort={effort}
        controls={<TasksHeadControls />}
        renderTranscript={(items) => renderItems(items, { onDrillIn: (id) => s().drillAgent(id) })}
        acts={acts}
      />
    </ThreadEngineContext.Provider>
  )
}
