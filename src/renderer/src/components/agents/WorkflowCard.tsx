// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionTask, WorkflowPlan } from '../../store/types'
import type { OpenGate } from '../../tasks/gate'
import { isTaskRunning } from '../../tasks/task-status'
import { useNow } from '../lib/useNow'
import { FactDot, Facts } from '../lib/FactDot'
import { workflowAnchorView, type WfChip } from '../../tasks/workflow-anchor'
import type { PhaseFill } from '../../tasks/workflow-progress'

export function WorkflowGlyph() {
  return (
    <svg viewBox="0 0 16 16" strokeWidth={1.4} aria-hidden="true">
      <path d="M4 3.2v9.6" />
      <circle cx="4" cy="8" r="1.7" />
      <circle cx="12" cy="4" r="1.5" />
      <circle cx="12" cy="8" r="1.5" />
      <circle cx="12" cy="12" r="1.5" />
      <path d="M5.6 8H10.4M5.6 7.1 10.4 4.6M5.6 8.9 10.4 11.4" />
    </svg>
  )
}

export function WfChipView({ chip }: { chip: WfChip }) {
  return (
    <span className={`wf-state ${chip.tone}`}>
      <span className="d">{chip.glyph}</span>
      <span>
        <Facts text={chip.text} />
      </span>
    </span>
  )
}


function Pmeter({ fills }: { fills: PhaseFill[] }) {
  if (!fills.length) return null
  return (
    <span className="pmeter" aria-hidden="true">
      {fills.map((f, j) => (
        <i key={j} className={f === 'done' ? 'done' : f === 'live' ? 'live' : ''} />
      ))}
    </span>
  )
}

export function WorkflowCard({
  task,
  plan,
  gate,
  launchError,
  onOpen
}: {
  task: SessionTask | undefined
  plan: WorkflowPlan | undefined
  gate?: OpenGate | undefined
  launchError?: string | undefined
  onOpen: () => void
}) {
  const now = useNow(isTaskRunning(task))
  const view = workflowAnchorView(task, plan, now, { gate, launchError })

  return (
    <div
      className={`wf-card c-${view.state}`}
      role="button"
      tabIndex={0}
      aria-label={`Open the ${view.name} workflow`}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen()
        }
      }}
    >
      <span className="wf-badge">
        <WorkflowGlyph />
      </span>
      <span className="wf-main">
        <span className="wf-l1">
          <span className="nm">
            <b>{view.name}</b>
            <span className="desc">
              <FactDot />
              workflow
            </span>
          </span>
          {view.chip ? (
            <WfChipView chip={view.chip} />
          ) : (
            <span className="wf-spawning">spawning…</span>
          )}
        </span>
        <span className="wf-sub">
          <Pmeter fills={view.fills} />
          {view.state === 'asks' ? (
            <span className="txt">
              {view.agentName ? <b>{view.agentName}</b> : 'An agent'} needs you to review a permission
              — open the run.
            </span>
          ) : (
            view.tail && (
              <span className={`txt${view.tailSynth ? ' synth' : ''}`}>
                <Facts text={view.tail} />
              </span>
            )
          )}
        </span>
      </span>
    </div>
  )
}
