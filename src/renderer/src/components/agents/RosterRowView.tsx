// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, type ReactNode } from 'react'
import { taskElapsedMs } from '../../tasks/task-status'
import { formatDuration, formatStopwatch } from '../lib/format'
import { rowAriaLabel, type RosterRow } from '../../tasks/roster-view'
import { DoneTick, EqBars, SpeciesMark } from './bgGlyphs'
import { trace } from '../lib/trace'
import { FactDot, Facts } from '../lib/FactDot'

const log = trace('tasks')

function liveElapsed(row: RosterRow, now: number): string | undefined {
  if (row.outliving) return row.outliving.since !== undefined ? formatStopwatch(now - row.outliving.since) : undefined
  return row.info.live ? formatStopwatch(taskElapsedMs(row.info.live, now)) : undefined
}

function StateToken({ row, now }: { row: RosterRow; now: number }) {
  const live = row.info.live
  switch (row.token) {
    case 'live':
      return (
        <span className="bt-el live">
          <EqBars />
          {liveElapsed(row, now)}
        </span>
      )
    case 'watch':
      return (
        <span className="bt-el watch">
          <span className="pulse" aria-hidden="true" />
          watching
        </span>
      )
    case 'fail':
      return <span className="bt-el fail">failed</span>
    case 'stopped':
      return <span className="bt-el stopped">stopped</span>
    case 'done': {
      const took = live ? formatDuration(taskElapsedMs(live, now)) : undefined
      return (
        <span className="bt-el done">
          <DoneTick />
          {took}
        </span>
      )
    }
  }
}

function RowPredicate({ row }: { row: RosterRow }) {
  const parts: ReactNode[] = []
  if (row.askedInThread)
    parts.push(
      <span className="ask-stamp">
        asked in thread
      </span>
    )
  if (row.predicate)
    parts.push(row.mono === 'predicate' ? <span className="mono">{row.predicate}</span> : <Facts text={row.predicate} />)
  if (row.outliving) {
    const { label, mono } = row.outliving
    parts.push(mono ? <span className="mono">{label}</span> : label)
  }
  if (parts.length === 0) return null
  return (
    <span>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <FactDot />}
          {part}
        </Fragment>
      ))}
    </span>
  )
}

export function RosterRowView({
  row,
  now,
  onOpen,
  current = false
}: {
  row: RosterRow
  now: number
  onOpen: (taskId: string) => void
  current?: boolean
}) {
  const open = () => {
    log('roster.open', { taskId: row.info.taskId, kind: row.kind, token: row.token })
    onOpen(row.info.taskId)
  }
  return (
    <div
      className="bt-row"
      data-kind={row.kind}
      role="button"
      tabIndex={0}
      aria-current={current || undefined}
      aria-label={rowAriaLabel(row)}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          open()
        }
      }}
    >
      <span className="bt-badge">
        <SpeciesMark kind={row.kind} />
      </span>
      <span className="bt-what">
        <b className={row.mono === 'subject' ? 'mono' : undefined}>{row.subject}</b>
        <RowPredicate row={row} />
      </span>
      <StateToken row={row} now={now} />
    </div>
  )
}
