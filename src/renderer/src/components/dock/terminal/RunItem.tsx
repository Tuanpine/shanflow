// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { InAppPlacement, SmartRunView } from '@shared/protocol'
import { useStore } from '../../../store'
import { overlayAbove } from '../../../store/surface-ladder'
import { PlacementShell } from '../../lib/placement/PlacementShell'
import { RenameableName } from '../../lib/RenameableName'
import { RunOutput, type RunOutputPart } from '../../smartrun/RunOutput'
import { asksFirst } from '../../smartrun/runMeta'
import { RunHeadButtons, RunHeadState } from '../../smartrun/RunHead'
import { SecondConfirm } from '../../smartrun/SecondConfirm'
import { focusComposer, TERMINAL_MODES } from './terminalTool'

function useRunParts(run: SmartRunView): RunOutputPart[] {
  const output = useStore((s) => s.smartRunOutput[run.id])
  const stopOutput = useStore((s) => s.smartRunStopOutput[run.id])
  const parts = run.steps.flatMap((cmd, i) => {
    const text = output?.[i]
    const state = run.stepStates[i]
    return text != null || (state && state !== 'await' && state !== 'skipped') ? [{ cmd, text: text ?? '' }] : []
  })
  if (stopOutput) parts.push({ cmd: run.stop, text: stopOutput })
  return parts
}

function endedTail(run: SmartRunView): string | undefined {
  const last = run.lastResult
  if (run.status === 'running' || !last) return undefined
  return last.stopped ? 'stopped' : `process ended · exit ${last.exitCode ?? '?'}`
}

export function RunItem({ placement, run, aside }: { placement: InAppPlacement; run: SmartRunView; aside?: ReactNode }): React.JSX.Element {
  const updateSmartRun = useStore((s) => s.updateSmartRun)
  const runSmartRun = useStore((s) => s.runSmartRun)
  const stopSmartRun = useStore((s) => s.stopSmartRun)
  const restartSmartRun = useStore((s) => s.restartSmartRun)
  const openRunAddress = useStore((s) => s.openRunAddress)
  const openSmartRun = useStore((s) => s.openSmartRun)
  const openSmartRunConfirm = useStore((s) => s.openSmartRunConfirm)
  const placeTerminal = useStore((s) => s.placeTerminal)
  const backToTermList = useStore((s) => s.backToTermList)
  const closeTerminalTool = useStore((s) => s.closeTerminalTool)
  const pending = useStore((s) => s.smartRunPending[run.id])
  const confirming = useStore((s) => s.smartRunConfirm === run.id && s.smartRunPopup !== run.id)
  const parts = useRunParts(run)
  const live = run.status === 'running'

  return (
    <PlacementShell
      overlayAbove={() => overlayAbove(useStore.getState())}
      className={`term-detail run-detail${live && run.service ? ' svc-up' : ''}`}
      placement={placement}
      allowedModes={TERMINAL_MODES}
      onPlacement={placeTerminal}
      widthTool="terminal"
      label="Terminal"
      title={
        <>
          {live && <span className="glyph run" role="img" aria-label="running" data-tip="Running" />}
          <RenameableName name={run.name} editTitle="Rename run" onCommit={(name) => updateSmartRun(run.id, { name })} />
          <RunHeadState run={run} pending={pending} className="run-state" onOpenAddress={openRunAddress} />
        </>
      }
      dockFocusRing
      onDockEscape={focusComposer}
      actions={
        <>
          <span className="td-proc">
            <RunHeadButtons
              run={run}
              pending={pending}
              handlers={{
                onRun: () => (asksFirst(run) ? openSmartRunConfirm(run.id) : runSmartRun(run.id)),
                onStop: () => stopSmartRun(run.id),
                onRestart: () => restartSmartRun(run.id),
                onOpenAddress: openRunAddress
              }}
            />
            <button className="ladder-btn" data-tip="Edit steps" onClick={() => openSmartRun(run.id)}>
              Edit
            </button>
          </span>
          <span className="td-fw" role="separator" aria-orientation="vertical" />
        </>
      }
      {...(placement === 'full' ? { aside } : { backLabel: 'Terminal', backTitle: 'Back to Terminal', onBack: backToTermList })}
      closeInDock
      onClose={closeTerminalTool}
      closeTitle="Close"
    >
      <div className="term-stage run-stage">
        {confirming ? <SecondConfirm run={run} /> : <RunOutput key={run.id} parts={parts} tail={endedTail(run)} live={live} />}
      </div>
    </PlacementShell>
  )
}
