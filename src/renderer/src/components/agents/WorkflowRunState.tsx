// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionTask } from '../../store/types'
import { taskOutcome, taskStalled } from '../../tasks/task-status'
import { assertNever } from '../lib/assertNever'
import { EqBars } from './bgGlyphs'
import { CheckGlyph, RingGlyph } from './PhaseAgents'

export type RunSt = 'run' | 'stall' | 'pause' | 'done' | 'stop' | 'fail' | 'wait'

export interface RunReading {
  st: RunSt
  word: string
}

export function runReading(
  task: SessionTask | undefined,
  now: number,
  waiting: boolean,
  launchFailed = false
): RunReading {
  if (waiting) return { st: 'wait', word: 'Waiting for you' }
  if (launchFailed) return { st: 'fail', word: 'Failed' }
  if (!task) return { st: 'run', word: 'Running' }
  const outcome = taskOutcome(task)
  switch (outcome) {
    case 'running':
      return taskStalled(task, now) ? { st: 'stall', word: 'Stalled' } : { st: 'run', word: 'Running' }
    case 'paused':
      return { st: 'pause', word: 'Paused' }
    case 'completed':
      return { st: 'done', word: 'Done' }
    case 'failed':
      return { st: 'fail', word: 'Failed' }
    case 'stopped':
      return { st: 'stop', word: 'Stopped' }
    default:
      return assertNever(outcome)
  }
}

function RunGlyph({ st }: { st: RunSt }) {
  switch (st) {
    case 'run':
      return <EqBars />
    case 'stall':
      return <RingGlyph />
    case 'pause':
      return (
        <svg viewBox="0 0 24 24">
          <rect x="6.6" y="5" width="3.6" height="14" rx="1" />
          <rect x="13.8" y="5" width="3.6" height="14" rx="1" />
        </svg>
      )
    case 'done':
      return <CheckGlyph />
    case 'stop':
      return <span className="sq" />
    case 'fail':
      return (
        <svg viewBox="0 0 24 24">
          <path d="M7 7l10 10M17 7 7 17" />
        </svg>
      )
    case 'wait':
      return (
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="8" />
          <circle className="core" cx="12" cy="12" r="3.5" />
        </svg>
      )
  }
}

export function RunMark({ st }: { st: RunSt }) {
  return (
    <span className={`mk rs-${st}`} aria-hidden="true">
      <RunGlyph st={st} />
    </span>
  )
}
