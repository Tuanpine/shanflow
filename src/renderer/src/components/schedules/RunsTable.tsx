// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { ScheduledRun, ScheduleView } from '@shared/protocol'
import { useStore } from '../../store'
import { sessionStatus } from '../../store/session-status'
import { trace } from '../lib/trace'
import { FixLink } from './FixLink'
import { FactDot } from '../lib/FactDot'
import { RunGlyphMark } from './marks'
import { runLine, type RunLine, type RunLive } from './run-outcome'
import { dayClock, dueWords, durWords } from './when-words'

const log = trace('schedules')
const RUNS_SHOWN = 10

const REASON_TAG: Partial<Record<ScheduledRun['reason'], string>> = { 'catch-up': 'catch-up', 'run-now': 'by you' }
const TONE_CLASS: Record<RunLine['tone'], string> = { reply: 'how rep', need: 'how need', fact: 'how' }

interface RowFacts {
  now: number
  exists: boolean
  newest: boolean
  unfolded: boolean
}

interface RunRowModel {
  line: RunLine
  reply?: string | undefined
  go: boolean
  open: string
  title?: string | undefined
  at: number
  dur: string
}

function duration(run: ScheduledRun, now: number): string {
  if (run.endedAt !== undefined) return durWords(run.endedAt - run.firedAt)
  return run.outcome === 'running' ? durWords(now - run.firedAt) : ''
}

function openWord(exists: boolean, reply: string | undefined, unfolded: boolean): string {
  if (exists) return 'open ↦'
  if (!reply) return ''
  return unfolded ? 'reply ▴' : 'reply ▾'
}

function rowTitle(run: ScheduledRun, line: RunLine, reply: string | undefined, now: number): string | undefined {
  if (run.reason === 'catch-up') return `Catch-up for ${dayClock(run.scheduledFor, now)}`
  return reply ? 'Session gone; reply kept' : line.title
}

export function runRowModel(run: ScheduledRun, live: RunLive, f: RowFacts): RunRowModel {
  const line = runLine(run, live, f.newest)
  const reply = f.exists ? undefined : (run.reply ?? run.gist)
  return {
    line,
    reply,
    go: f.exists || !!reply,
    open: openWord(f.exists, reply, f.unfolded),
    title: rowTitle(run, line, reply, f.now),
    at: run.reason === 'catch-up' ? run.firedAt : run.scheduledFor,
    dur: duration(run, f.now)
  }
}

function HowCell({ task, run, line, needTitle }: { task: ScheduleView; run: ScheduledRun; line: RunLine; needTitle?: string | undefined }) {
  const tag = REASON_TAG[run.reason]
  return (
    <span className={TONE_CLASS[line.tone]} data-tip={line.tone === 'need' ? needTitle : undefined}>
      {tag && <span className="tagc">{tag}</span>}
      {line.text}
      {line.fix && (
        <>
          <FactDot />
          <FixLink fix={line.fix} view={task} />
        </>
      )}
    </span>
  )
}

interface RowProps {
  task: ScheduleView
  run: ScheduledRun
  now: number
  newest: boolean
  needTitle?: string | undefined
}

function useRunSession(sid: string): 'live' | 'archived' | null {
  return useStore((s) => {
    if (s.sessions.some((x) => x.id === sid)) return 'live'
    return s.archivedSessions.some((x) => x.id === sid) ? 'archived' : null
  })
}

function RunRow({ task, run, now, newest, needTitle }: RowProps) {
  const openSession = useStore((s) => s.openSession)
  const openSearchHit = useStore((s) => s.openSearchHit)
  const sid = run.sessionId ?? ''
  const session = useRunSession(sid)
  const exists = session !== null
  const status = useStore((s) => sessionStatus(s, sid))
  const unseen = useStore((s) => s.unseen[sid] ?? false)
  const [unfolded, setUnfolded] = useState(false)
  const m = runRowModel(run, { status, unseen }, { now, exists, newest, unfolded })
  const act = (): void => {
    if (!m.go) return
    log('run-open', { taskId: task.id, runId: run.id, kept: !exists, archived: session === 'archived' })
    if (session === 'archived') void openSearchHit(sid)
    else if (exists) void openSession(sid)
    else setUnfolded((u) => !u)
  }
  return (
    <>
      <div
        className={m.go ? 'rn go' : 'rn'}
        role={m.go ? 'button' : undefined}
        tabIndex={m.go ? 0 : undefined}
        aria-expanded={m.reply ? unfolded : undefined}
        data-tip={m.title}
        onClick={act}
        onKeyDown={(e) => {
          if ((e.key !== 'Enter' && e.key !== ' ') || e.target !== e.currentTarget) return
          e.preventDefault()
          act()
        }}
      >
        <span className="gl">
          <RunGlyphMark glyph={m.line.glyph} />
        </span>
        <span className="t">{dueWords(m.at, now)}</span>
        <HowCell task={task} run={run} line={m.line} needTitle={needTitle} />
        <span className="dur">{m.dur}</span>
        <span className="open">{m.open}</span>
      </div>
      {unfolded && m.reply && <div className="rn-reply">{m.reply}</div>}
    </>
  )
}

export function RunsTable({ task, now, needTitle }: { task: ScheduleView; now: number; needTitle?: string | undefined }) {
  const runs = task.runs.slice(0, RUNS_SHOWN)
  const newest = runs.find((r) => r.outcome !== 'running')?.id
  return (
    <div className="runs">
      {runs.map((run) => (
        <RunRow key={run.id} task={task} run={run} now={now} newest={run.id === newest} needTitle={run.outcome === 'running' ? needTitle : undefined} />
      ))}
    </div>
  )
}
