// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef, type UIEvent } from 'react'
import { useStore } from '../../store'
import { workflowAgentDrillId } from '../../store/workflow-agent-drill'
import { WorkflowAgentView } from './WorkflowAgentView'
import { WorkflowRunView } from './WorkflowRunView'
import { workflowAgent } from '../../tasks/workflow-progress'
import { findTask, planFor } from '../../tasks/task-fold'
import { workflowDisplayName, workflowLaunchError } from '../../tasks/workflow-anchor'
import { keyText } from '../lib/chords'
import { PlacementSwitcher } from '../lib/placement/PlacementSwitcher'
import type { PlacementMode } from '../lib/placement/mode'
import { TASKS_MODES } from './tasks-modes'

const BackGlyph = () => (
  <svg viewBox="0 0 24 24">
    <path d="M15 18l-6-6 6-6" />
  </svg>
)
const CloseGlyph = () => (
  <svg viewBox="0 0 24 24">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)
const RUN_MODES: PlacementMode[] = [...TASKS_MODES, 'full']

function RunPlacement({ full }: { full: boolean }) {
  const tasksAt = useStore((s) => s.tasksAt ?? 'dock')
  const place = (m: PlacementMode): void => {
    const s = useStore.getState()
    s.setWorkflowFull(m === 'full')
    if (m !== 'full') s.placeTasks(m)
  }
  return (
    <PlacementSwitcher
      placement={full ? 'full' : tasksAt}
      allowedModes={RUN_MODES}
      onPlacement={place}
      label="Workflow run placement"
    />
  )
}

const backToRun = (): void => {
  const s = useStore.getState()
  s.popAgentTo(s.agentStack.length - 2)
}

export function WorkflowMonitor({
  taskId,
  agentIndex,
  onClose
}: {
  taskId: string
  agentIndex?: number | undefined
  onClose: () => void
}) {
  const activeId = useStore((s) => s.activeId)
  const tasks = useStore((s) => (activeId ? s.tasks[activeId] : undefined))
  const workflowPlans = useStore((s) => (activeId ? s.workflowPlans[activeId] : undefined))
  const full = useStore((s) => s.workflowFull)
  const rootRef = useRef<HTMLDivElement>(null)
  const paneRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const runTop = useRef(0)
  const opener = useRef<HTMLElement | null>(null)

  const task = findTask(tasks, taskId)
  const plan = planFor(workflowPlans, taskId, task)
  const launchError = useStore((s) =>
    workflowLaunchError(s.threads[s.activeId ?? '']?.find((it) => it.id === taskId))
  )
  const name = workflowDisplayName(plan, task)
  const agent = agentIndex === undefined ? undefined : workflowAgent(task, agentIndex)
  const shownIndex = agent?.index

  useLayoutEffect(() => {
    const scroller = full ? rootRef.current : paneRef.current
    if (scroller) scroller.scrollTop = shownIndex === undefined ? runTop.current : 0
    if (shownIndex !== undefined) backRef.current?.focus({ preventScroll: true })
    else opener.current?.focus({ preventScroll: true })
  }, [shownIndex, full])

  const remember = (e: UIEvent<HTMLElement>): void => {
    if (shownIndex === undefined) runTop.current = e.currentTarget.scrollTop
  }
  const openAgent = (index: number): void => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    useStore.getState().drillAgent(workflowAgentDrillId(index))
  }

  const pane = (
    <div className={`wfm${full ? '' : ' dock'}`} ref={paneRef} onScroll={remember}>
      <div className="wfm-win">
        <header className="topbar">
          {agent ? (
            <button ref={backRef} className="back" aria-label={`Back to ${name}`} onClick={backToRun}>
              <BackGlyph /> <span className="bk-word">{name}</span>
            </button>
          ) : (
            <button className="back" onClick={onClose}>
              <BackGlyph /> Tasks
            </button>
          )}
          <span className="crumb">
            <b>{agent?.label ?? name}</b>
          </span>
          <span className="wfm-place">
            <RunPlacement full={full} />
          </span>
          <button className="close" aria-label="Close" data-tip="Close" data-key={keyText({ key: 'Escape' })} onClick={onClose}>
            <CloseGlyph />
          </button>
        </header>

        <div className="wfm-run" hidden={agent !== undefined}>
          <WorkflowRunView
            task={task}
            plan={plan}
            name={name}
            launchError={task ? undefined : launchError}
            onClose={onClose}
            onOpenAgent={openAgent}
          />
        </div>

        {agent && (
          <WorkflowAgentView
            key={agent.index}
            task={task}
            agent={agent}
          />
        )}
      </div>
    </div>
  )
  if (!full) return pane
  return (
    <div
      ref={rootRef}
      className="wfmon"
      onScroll={remember}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <aside className="wfmon-panel" role="dialog" aria-label="Workflow run monitor">
        {pane}
      </aside>
    </div>
  )
}
