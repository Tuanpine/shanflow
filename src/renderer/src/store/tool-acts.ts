// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { asProjectId, type BrowserMarksAct, type ToolAct } from '@shared/protocol'
import { trace } from '../components/lib/trace'
import type { StoreGet } from './slices/kit'
import { sessionEngineOf } from './context-window'
import { deriveTaskView, redirectPrefill } from '../tasks/task-view'

const log = trace('store')

export function browserMarksFromWindow(get: StoreGet, act: BrowserMarksAct): void {
  get().receivePageNotes(act)
}

export function redirectFromWindow(get: StoreGet, sessionId: string, taskId: string): void {
  const s = get()
  const tasks = s.tasks[sessionId]
  const data = { thread: s.threads[sessionId] ?? [], runs: s.subAgentRuns[sessionId] ?? {}, meta: {}, tasks }
  const view = deriveTaskView(data, [taskId])
  const task = view?.liveTask ?? tasks?.[taskId] ?? { taskId }
  s.requestRestore(redirectPrefill(sessionEngineOf(s, sessionId), view?.subject ?? 'delegated', task))
}

export async function runToolAct(get: StoreGet, act: ToolAct): Promise<void> {
  log('toolWindows.act', { kind: act.kind })
  if (act.kind === 'open-settings') {
    get().selectProject(asProjectId(act.projectId))
    return get().openSettings(act.section)
  }
  if (act.kind === 'file-commit') return get().showFileCommit(act.path, act.commit)
  if (get().activeId !== act.sessionId) await get().openSession(act.sessionId)
  switch (act.kind) {
    case 'quote':
      return get().quoteToComposer(act.text)
    case 'aside':
      return get().seedAsideAttach(act.text)
    case 'edit-run':
      return get().openSmartRun(act.runId)
    case 'stop-turn':
      return get().interrupt(act.sessionId)
    case 'browser-marks':
      return browserMarksFromWindow(get, act)
    case 'redirect':
      return redirectFromWindow(get, act.sessionId, act.taskId)
    case 'tasks-open':
      return get().showAgentStack(act.stack)
  }
}
