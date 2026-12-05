// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RefObject } from 'react'
import type { SessionTask } from '../../store/types'
import type { AgentStatus } from '../../tasks/roster-agents'
import type { TaskKind } from '../../tasks/task-kind'
import { taskEndState, taskIdleMs, taskStalled } from '../../tasks/task-status'
import { MarkdownText } from '../thread/MarkdownText'
import { formatDuration, formatStopwatch, tokensShort } from '../lib/format'
import { DoneTick, EqBars } from './bgGlyphs'
import { Facts } from '../lib/FactDot'

export type RunState = 'running' | 'stalled' | 'done' | 'blocked' | 'stopped'

export function deriveRunState(
  t: SessionTask | undefined,
  cardStatus: AgentStatus | undefined,
  now: number
): RunState {
  if (!t) {
    if (cardStatus === 'run') return 'running'
    if (cardStatus === 'fail') return 'blocked'
    return 'done'
  }
  const end = taskEndState(t)
  if (end === 'live') return taskStalled(t, now) ? 'stalled' : 'running'
  return end === 'failed' ? 'blocked' : end
}

function stateReading(runState: RunState, elapsedMs: number | undefined, idleMs: number | undefined): string {
  const took = formatDuration(elapsedMs)
  switch (runState) {
    case 'running': {
      const clock = formatStopwatch(elapsedMs)
      return clock ? `Running · ${clock}` : 'Running'
    }
    case 'stalled': {
      const idleMin = idleMs != null ? Math.floor(idleMs / 60_000) : undefined
      return idleMin ? `Stalled · ${idleMin}m idle` : 'Stalled'
    }
    case 'done':
      return took ? `Done · ${took}` : 'Done'
    case 'blocked':
      return took ? `Blocked · ${took}` : 'Blocked'
    case 'stopped':
      return took ? `Stopped · ${took}` : 'Stopped'
  }
}

export function BgTaskMeta({
  runState,
  elapsedMs,
  idleMs,
  model,
  effort,
  tokens
}: {
  runState: RunState
  elapsedMs: number | undefined
  idleMs: number | undefined
  model: string | undefined
  effort?: string | undefined
  tokens: number | undefined
}) {
  return (
    <div className="bt-meta">
      <span className={`bt-state${runState === 'blocked' ? ' bad' : ''}`}>
        <span className="mk" aria-hidden="true">
          <StateMark runState={runState} />
        </span>
        <Facts text={stateReading(runState, elapsedMs, idleMs)} />
      </span>
      {model && <span>{model}</span>}
      {effort && <span>{effort} effort</span>}
      {tokens != null && tokens > 0 && <span>{tokensShort(tokens)} tokens</span>}
    </div>
  )
}

function StateMark({ runState }: { runState: RunState }) {
  switch (runState) {
    case 'running':
      return <EqBars />
    case 'stalled':
      return <span className="ring" />
    case 'done':
      return <DoneTick />
    case 'blocked':
      return <CrossMark />
    case 'stopped':
      return <span className="sq" />
  }
}

const CrossMark = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.8}>
    <path d="M3 3l6 6M9 3L3 9" />
  </svg>
)

export const Chev = () => (
  <svg className="chev" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth={1.5}>
    <path d="M3 1.5L7 5l-4 3.5" />
  </svg>
)

function resultFallback(kind: TaskKind): string {
  if (kind === 'command') return 'This background command returned no result.'
  if (kind === 'monitor') return 'This monitor watch reported no events.'
  return 'The delegate returned no result.'
}

function BgTaskStall({ liveTask, parked, now }: { liveTask: SessionTask; parked: boolean; now: number }) {
  const idleMs = taskIdleMs(liveTask, now) ?? 0
  const idleMin = Math.max(1, Math.floor(idleMs / 60_000))
  const idle = formatStopwatch(idleMs)
  return (
    <div className={`bt-stall${parked ? ' parked' : ''}`}>
      <div className="bt-stall-head">
        <span className="glyph" aria-hidden="true" />
        No progress for {idleMin}m
      </div>
      <p>
        The delegate is still holding but hasn&rsquo;t streamed a new step in {idle} — it
        may be thinking or waiting on I/O. A stall isn&rsquo;t a failure; nothing was returned and nothing
        was lost. Keep waiting, or stop it below.
      </p>
      <div className="bt-stall-meta">
        {!!liveTask.usage?.totalTokens && (
          <span className="m">
            <span className="num">{tokensShort(liveTask.usage.totalTokens)}</span> tokens
          </span>
        )}
        <span className="m">
          <span className="num">{liveTask.usage?.toolUses ?? 0}</span> tool calls
        </span>
        <span className="m">
          last step <span className="num">{idle}</span> ago
        </span>
        <span className="idle-tag">Idle</span>
      </div>
      {parked && (
        <span className="blocks-note">
          Your turn is parked on this delegate — it needs you to keep waiting or stop it.
        </span>
      )}
    </div>
  )
}

export function BgTaskRunState({
  runState,
  liveTask,
  parked,
  result,
  kind,
  settledMs,
  now,
  resultOpen,
  onResultToggle,
  resultRef
}: {
  runState: RunState
  liveTask: SessionTask | undefined
  parked: boolean
  result: string | undefined
  kind: TaskKind
  settledMs: number | undefined
  now: number
  resultOpen: boolean | null
  onResultToggle: (open: boolean) => void
  resultRef: RefObject<HTMLElement | null>
}) {
  if (runState === 'running') {
    if (!liveTask?.summary) return null
    return (
      <div className="bt-live">
        <div className="bt-summary">
          <span className="mk" aria-hidden="true">
            <EqBars />
          </span>
          {liveTask.summary}
        </div>
      </div>
    )
  }
  if (runState === 'stalled') {
    if (!liveTask) return null
    return <BgTaskStall liveTask={liveTask} parked={parked} now={now} />
  }
  if (runState === 'done' && !result) return null
  return (
    <BgTaskResult
      runState={runState}
      liveTask={liveTask}
      result={result}
      kind={kind}
      settledMs={settledMs}
      resultOpen={resultOpen}
      onResultToggle={onResultToggle}
      resultRef={resultRef}
    />
  )
}

function BgTaskResult({
  runState,
  liveTask,
  result,
  kind,
  settledMs,
  resultOpen,
  onResultToggle,
  resultRef
}: {
  runState: RunState
  liveTask: SessionTask | undefined
  result: string | undefined
  kind: TaskKind
  settledMs: number | undefined
  resultOpen: boolean | null
  onResultToggle: (open: boolean) => void
  resultRef: RefObject<HTMLElement | null>
}) {
  if (runState === 'done' && result) {
    return (
      <div className="bt-response" ref={(el) => void (resultRef.current = el)}>
        <div className="bt-response-head">
          <span className="eyebrow">Result returned to the main agent</span>
          {formatDuration(settledMs) && <span className="rmeta">{formatDuration(settledMs)}</span>}
        </div>
        <div className="bt-response-body">
          <MarkdownText text={result} />
        </div>
      </div>
    )
  }
  const blocked = runState === 'blocked'
  const body = result ?? (blocked ? (liveTask?.error ?? 'The run couldn’t finish — nothing was returned to the main agent.') : resultFallback(kind))
  return (
    <details
      className={`bt-result${blocked ? ' blocked' : ''}`}
      ref={(el) => void (resultRef.current = el)}
      open={resultOpen ?? blocked}
      onToggle={(e) => onResultToggle(e.currentTarget.open)}
    >
      <summary>
        <Chev />
        <span className="eyebrow">
          {blocked ? 'Blocked' : runState === 'stopped' ? 'Stopped' : 'Result returned to the main agent'}
        </span>
        {formatDuration(settledMs) && <span className="rmeta">{formatDuration(settledMs)}</span>}
      </summary>
      <div className="bt-result-body">
        <MarkdownText text={body} />
      </div>
    </details>
  )
}
