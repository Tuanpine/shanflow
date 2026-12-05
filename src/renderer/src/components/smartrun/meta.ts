// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunStepStatus, SmartRunView } from '@shared/protocol'
import { fmtDuration, readyAddress } from './runMeta'

export { asksFirst, fmtDuration, fmtElapsed, runDisabledReason, runVerb, settledEnd, stopRunTip } from './runMeta'

export interface StateWord {
  text: string
  tone: 'live' | 'quiet' | 'bad'
  address?: { host: string; url: string }
}

export function stateWord(run: SmartRunView): StateWord | null {
  if (run.status === 'analyzing') return { text: 'Analyzing…', tone: 'live' }
  if (run.status === 'running') return liveWord(run)
  const last = run.lastResult
  if (!last) return null
  if (run.status === 'stopped') return { text: '■ Stopped', tone: 'quiet' }
  const exit = last.exitCode ?? '?'
  if (run.type === 'service') return { text: `✗ Crashed · exit ${exit}`, tone: 'bad' }
  if (run.status === 'failed') return { text: `✗ Failed · exit ${exit} · ${fmtDuration(last.durationMs)}`, tone: 'bad' }
  return { text: `✓ Passed · ${fmtDuration(last.durationMs)}`, tone: 'quiet' }
}

function liveWord(run: SmartRunView): StateWord {
  if (run.awaitingInput) return { text: 'Waiting on input', tone: 'live' }
  const address = readyAddress(run)
  if (address) return { text: 'Ready', tone: 'live', address }
  if (run.service?.state === 'starting') return { text: 'Starting', tone: 'live' }
  const step = run.stepStates.indexOf('executing')
  const text =
    run.type === 'task' && run.steps.length > 1 && step >= 0 ? `Running · step ${step + 1} of ${run.steps.length}` : 'Running'
  return { text, tone: 'live' }
}

export function effectiveStepStates(run: SmartRunView): SmartRunStepStatus[] {
  return run.stepStates.length === run.steps.length
    ? run.stepStates
    : run.steps.map(() => 'await')
}

export function runFolder(run: SmartRunView, projectPath: string | undefined): string | null {
  const cwd = run.cwd ?? run.lastResult?.cwd
  if (!cwd || !projectPath || cwd === projectPath) return null
  return cwd.split(/[\\/]/).filter(Boolean).pop() ?? cwd
}


export function steerPlaceholder(run: SmartRunView): string {
  if (run.status === 'analyzing') return 'Steer the analysis — e.g. “it’s the e2e suite I care about”'
  if (run.awaitingInput) return 'Or answer in your own words — I’ll relay it…'
  if (run.status === 'running') return 'Steer the agent — it’s watching this run'
  if (!run.steps.length) return 'Or type the command here — e.g. “npx vitest run”'
  if (run.status === 'failed') return 'e.g. “re-run just the failing file”'
  if (run.status === 'idle') return 'Refine it — e.g. “add coverage” (or edit the step directly)'
  return 'Ask or adjust — e.g. “run the full suite next”'
}
