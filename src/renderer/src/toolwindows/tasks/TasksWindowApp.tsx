// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, type Dispatch } from 'react'
import type { ToolScope } from '@shared/protocol'
import { ToolWindowFrame } from '../ToolWindowFrame'
import { useEffortLevel } from '../../components/agents/useEffortLevel'
import { effortTarget, taskLive, type TaskSessionData } from '../../tasks/task-view'
import { TaskDetailView, type TaskDetailActs } from '../../components/agents/TaskDetailView'
import { TasksRoster } from '../../components/agents/TasksRoster'
import { rosterItems } from '../../tasks/roster-view'
import { pressed } from '../toolKeys'
import { openStack, type TasksWindowAction, type TasksWindowState } from './tasksWindowState'
import { useTasksWindow } from './useTasksWindow'
import { log, logFailedCall } from './windowLog'
import { WindowTranscript } from './WindowTranscript'

function windowActs(
  sessionId: string,
  stack: string[],
  dispatch: Dispatch<TasksWindowAction>
): TaskDetailActs & { onStopAll: () => void } {
  return {
    onDrill: (taskId) => dispatch({ kind: 'drill', taskId }),
    onBack: stack.length > 1 ? () => dispatch({ kind: 'back' }) : undefined,
    onRedirect: (task) => void window.api.toMainWindow({ kind: 'redirect', sessionId, taskId: task.taskId }),
    onStop: (taskIds) => {
      log('window.stopTask', { taskIds })
      for (const id of taskIds) void window.api.stopTask(sessionId, id).catch(logFailedCall('stopTask'))
      dispatch({ kind: 'stopped', taskIds, at: Date.now() })
    },
    onStopAll: () => void window.api.toMainWindow({ kind: 'stop-turn', sessionId }),
    onOutputFile: (path) => void window.api.openFileViewer({ path }),
    readOutput: (taskId) => window.api.getTaskOutput(sessionId, taskId).catch(() => null)
  }
}

async function carryStack(s: TasksWindowState): Promise<void> {
  if (s.sessionId) await window.api.toMainWindow({ kind: 'tasks-open', sessionId: s.sessionId, stack: s.stack })
}

function useBringBackKey(state: TasksWindowState): void {
  const ref = useRef(state)
  ref.current = state
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!pressed('rail.tasks', e) || !ref.current.sessionId) return
      e.preventDefault()
      const { back } = ref.current
      void carryStack(ref.current).then(() => window.api.pressToolWindow('tasks', back))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

function TasksPanes({ state, dispatch }: { state: TasksWindowState; dispatch: Dispatch<TasksWindowAction> }) {
  const sessionId = state.sessionId!
  const data: TaskSessionData = { thread: state.items, runs: state.runs, meta: state.meta, tasks: state.tasks }
  const stack = openStack(state)
  const target = effortTarget(taskLive(data, stack))
  const effort = useEffortLevel((sid, id) => window.api.getSubAgentEffort(sid, id), sessionId, target.id, target.version)
  const acts = windowActs(sessionId, stack, dispatch)
  return (
    <div className="bt-frame tw-tasks">
      <TasksRoster
        data={{ items: rosterItems(state.items), runs: state.runs, tasks: state.tasks, plans: state.plans, localRunning: state.localRunning }}
        onOpen={(taskId) => dispatch({ kind: 'open', sessionId, taskId })}
        onStopAll={acts.onStopAll}
        currentId={stack[0]}
      />
      {stack.length > 0 && (
        <TaskDetailView
          key={stack.join('/')}
          data={data}
          stack={stack}
          supportedModels={state.models}
          localRunning={state.localRunning}
          effort={effort}
          renderTranscript={(items) => <WindowTranscript items={items} />}
          acts={acts}
        />
      )}
    </div>
  )
}

export function TasksWindowApp({ scope }: { scope: ToolScope | null }): React.JSX.Element {
  const [state, dispatch] = useTasksWindow()
  useBringBackKey(state)
  const title = (
    <>
      Background tasks{state.title && <span className="tw-sub"> — {state.title}</span>}
    </>
  )
  return (
    <ToolWindowFrame tool="tasks" scope={scope} title={title} offered={['float', 'dock']} beforeBack={() => carryStack(state)}>
      {state.sessionId && <TasksPanes state={state} dispatch={dispatch} />}
    </ToolWindowFrame>
  )
}
