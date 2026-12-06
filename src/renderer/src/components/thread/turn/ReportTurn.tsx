// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { memo, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import type { AgentEngine, ChildOutcome, ChildReportRow } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { GIST_CUT } from '@shared/nesting'
import { formatClock } from '@shared/schedule-time'
import { absoluteTime, useStore, type ThreadItem } from '../../../store'
import { ChevronRight, NestUp } from '../../icons'
import { MarkdownText } from '../MarkdownText'
import { weekdayClock } from '../../schedules/when-words'
import { trace } from '../../lib/trace'
import { FactDot } from '../../lib/FactDot'
import { FindingRow } from '../review/FindingRow'

const log = trace('thread')

type UserItem = Extract<ThreadItem, { role: 'user' }>

const REST_HREF = '#read-the-rest'
const FENCE_RE = /^ {0,3}(`{3,}|~{3,})/gm

function gistMarkdown(gist: string): string {
  if (!gist.endsWith(GIST_CUT)) return gist
  const head = gist.slice(0, -GIST_CUT.length)
  const fences = [...head.matchAll(FENCE_RE)].map((m) => m[1])
  const rest = `… [Read the rest ↦](${REST_HREF})`
  return fences.length % 2 ? `${head}\n${fences.at(-1)}\n\n${rest}` : `${head}${rest}`
}

export const ReportTurn = memo(function ReportTurn({ item }: { item: UserItem }) {
  const rows = item.nest?.kind === 'report' ? item.nest.rows : []
  return (
    <div className="turn report" data-turn-id={item.id}>
      {rows.map((row) => (
        <ReportLine key={row.childId} row={row} at={item.at} />
      ))}
    </div>
  )
})

export function ReportLine({ row, at }: { row: ChildReportRow; at: number | undefined }) {
  const listed = useStore((s) => s.sessions.some((x) => x.id === row.childId))
  const openSession = useStore((s) => s.openSession)
  const [open, setOpen] = useState(false)
  const words = hasBody(row)
  const openChild = (): void => {
    if (!listed) return
    log('report-open', { childId: row.childId })
    void openSession(row.childId)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.target !== e.currentTarget) return
    e.preventDefault()
    setOpen(!open)
  }
  return (
    <div className={`act report${open ? ' open' : ''}`}>
      <div
        className={`act-h${words ? ' expandable' : ''}`}
        role={words ? 'button' : undefined}
        tabIndex={words ? 0 : undefined}
        aria-expanded={words ? open : undefined}
        onClick={words ? () => setOpen(!open) : undefined}
        onKeyDown={words ? onKey : undefined}
      >
        <NestUp />
        <span className="act-target">
          <span className="nm">{row.title}</span> reported back
        </span>
        <span className="act-status">
          <Outcome outcome={row.outcome} engine={row.engine} />
          <OpenFindings n={row.findings?.length ?? 0} />
          {at !== undefined && (
            <time className="act-stat t" dateTime={new Date(at).toISOString()} data-tip={absoluteTime(at)}>
              {formatClock(at)}
            </time>
          )}
          {listed && (
            <button
              type="button"
              className="rp-open"
              data-tip={`Open “${row.title}”`}
              onClick={(e) => {
                e.stopPropagation()
                openChild()
              }}
            >
              open ↦
            </button>
          )}
        </span>
        {words && <ChevronRight className="act-chev" aria-hidden="true" />}
      </div>
      {open && <ReportBody row={row} onRest={openChild} />}
    </div>
  )
}

const hasBody = (row: ChildReportRow): boolean => !!row.gist || !!row.findings?.length

function OpenFindings({ n }: { n: number }) {
  if (!n) return null
  return <span className="act-stat">{n === 1 ? '1 open finding' : `${n} open findings`}</span>
}

function ReportBody({ row, onRest }: { row: ChildReportRow; onRest: () => void }) {
  return (
    <>
      {!!row.findings?.length && (
        <div className="cr-list cr-rp">
          {row.findings.map((f, i) => (
            <FindingRow key={i} item={{ ...f, status: 'open' }} />
          ))}
        </div>
      )}
      {!!row.gist && <Gist gist={row.gist} onRest={onRest} />}
    </>
  )
}

function Outcome({ outcome, engine }: { outcome: ChildOutcome; engine: AgentEngine }) {
  const openSettings = useStore((s) => s.openSettings)
  const name = ENGINE_NAME[engine]
  switch (outcome.kind) {
    case 'finished':
      return null
    case 'stopped':
      return <OutcomeWord tone="halt" glyph={<rect x="3" y="3" width="6" height="6" rx="1" />}>stopped</OutcomeWord>
    case 'failed':
      return <OutcomeWord tone="fail" glyph={<path d="M3 3l6 6M9 3l-6 6" />}>failed</OutcomeWord>
    case 'limit': {
      return (
        <OutcomeWord glyph={<><circle cx="6" cy="6" r="4.6" /><path d="M6 3.4V6l1.8 1.1" /></>}>
          <span>
            {`hit ${name}’s usage limit`}
            {outcome.resetsAt !== undefined && (
              <>
                <FactDot />
                resets {weekdayClock(outcome.resetsAt)}
              </>
            )}
          </span>
        </OutcomeWord>
      )
    }
    case 'signed-out':
      return (
        <span className="rp-out">
          <span>
            {`signed out of ${name}`}
            <FactDot />
            <button type="button" className="fix" onClick={(e) => { e.stopPropagation(); openSettings(engine) }}>
              Sign in
            </button>
          </span>
        </span>
      )
  }
}

function OutcomeWord({ tone, glyph, children }: { tone?: 'fail' | 'halt'; glyph: ReactNode; children: ReactNode }) {
  return (
    <span className={tone ? `rp-out ${tone}` : 'rp-out'}>
      <svg viewBox="0 0 12 12" aria-hidden="true">
        {glyph}
      </svg>
      {children}
    </span>
  )
}

function Gist({ gist, onRest }: { gist: string; onRest: () => void }) {
  const onClick = (e: MouseEvent<HTMLDivElement>): void => {
    if (!(e.target instanceof Element) || !e.target.closest(`a[href="${REST_HREF}"]`)) return
    e.preventDefault()
    onRest()
  }
  return (
    <div className="rp-gist" onClick={onClick}>
      <MarkdownText text={gistMarkdown(gist)} />
    </div>
  )
}
