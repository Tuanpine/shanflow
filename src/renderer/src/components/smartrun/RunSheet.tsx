// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunView } from '@shared/protocol'
import { useStore } from '../../store'
import { EditableCommand } from './EditableCommand'
import { SecondConfirm } from './SecondConfirm'
import { effectiveStepStates, runFolder } from './meta'
import { CopyAll, StepRow, StopRow } from './RunStep'

function ShieldIcon(): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4}>
      <path d="M8 1.8l5 2v4.1c0 3-2.1 5.3-5 6.3-2.9-1-5-3.3-5-6.3V3.8z" />
    </svg>
  )
}

function NetIcon(): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4}>
      <circle cx="8" cy="8" r="6" />
      <path d="M2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12" />
    </svg>
  )
}

const TYPE_TIP = {
  task: 'Finishes on its own, like a build or tests',
  service: 'Keeps running until you stop it, like a dev server'
} as const

function RunTop({ run }: { run: SmartRunView }): React.JSX.Element {
  return (
    <div className="rp-top">
      <span className="rp-lbl">Run</span>
      {run.steps.length > 0 && (
        <span className="rp-type" data-tip={TYPE_TIP[run.type]}>
          {run.type === 'task' ? 'Task' : 'Service'}
        </span>
      )}
      {run.consequence && (
        <span className={`rp-cons${run.risk ? ' risk' : ''}`} data-tip="What this run touches">
          {run.risk ? <NetIcon /> : <ShieldIcon />}
          {run.consequence}
        </span>
      )}
    </div>
  )
}

export function RunSheet({ run }: { run: SmartRunView }): React.JSX.Element {
  const confirming = useStore((s) => s.smartRunConfirm === run.id)
  return (
    <>
      <RunTop run={run} />
      {confirming ? (
        <SecondConfirm run={run} />
      ) : run.status === 'analyzing' ? (
        <div className="pane-body run-empty">
          <span>Nothing has run — the agent is still reading the project.</span>
        </div>
      ) : run.steps.length ? (
        <RunSteps run={run} />
      ) : (
        <FirstStep run={run} />
      )}
    </>
  )
}

function RunSteps({ run }: { run: SmartRunView }): React.JSX.Element {
  const states = effectiveStepStates(run)
  const finished = run.status !== 'running' && run.lastResult != null && states.some((s) => s !== 'await')
  return (
    <div className="pane-body rp-body">
      <div className="rp-ph">
        Start
        <CopyAll steps={run.steps} />
      </div>
      {run.steps.map((cmd, i) => (
        <StepRow key={i} run={run} cmd={cmd} index={i} status={states[i]!} />
      ))}
      {run.stop && (
        <>
          <div className="rp-ph">Stop</div>
          <StopRow run={run} />
        </>
      )}
      <RunTail run={run} finished={finished} />
    </div>
  )
}

function FirstStep({ run }: { run: SmartRunView }): React.JSX.Element {
  const updateSmartRun = useStore((s) => s.updateSmartRun)
  return (
    <div className="pane-body rp-body">
      <div className="rs2">
        <div className="rs2-h">
          <span className="rs2-mk is-await">○</span>
          <span className="rs2-n">1</span>
          <EditableCommand
            className="rs-cmdedit"
            value=""
            placeholder="type the command"
            editTitle="Type command"
            onCommit={(cmd) => {
              if (cmd) updateSmartRun(run.id, { steps: [cmd] })
            }}
          />
        </div>
      </div>
    </div>
  )
}

function RunTail({ run, finished }: { run: SmartRunView; finished: boolean }): React.JSX.Element | null {
  const projectPath = useStore((s) => s.projects.find((p) => p.id === run.projectId)?.path)
  const folder = runFolder(run, projectPath)
  if (finished)
    return (
      <div className="rs-tail">
        process ended · exit {run.lastResult?.exitCode ?? '?'} · scrollback kept{folder ? ` · in ${folder}` : ''}
      </div>
    )
  return run.status === 'running' && folder ? <div className="rs-tail">running in {folder}</div> : null
}
