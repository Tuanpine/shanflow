// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, type ReactNode } from 'react'
import {
  asSessionId,
  type ExpiredCard,
  type ScheduleAction,
  type ScheduleNote,
  type ScheduleWhen
} from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { MIN_INTERVAL_MIN, formatClock } from '@shared/schedule-time'
import { absoluteTime, useStore } from '../../../store'
import { ScheduleClock } from '../../icons'
import { trace } from '../../lib/trace'
import { FactDot } from '../../lib/FactDot'
import { clipPrompt } from '../schedule-words'
import { inLine, relClock } from '../../schedules/when-words'
import { useThreadEngine, useThreadSession } from '../thread-engine'

const log = trace('thread')

type CardNote = Extract<ScheduleNote, { kind: 'card' }>
type Again = { label: string; prompt: string; when: ScheduleWhen }
interface NoteLine {
  body: ReactNode
  tip?: string | undefined
  again?: Again | undefined
  openTask?: string | undefined
}

const dotted = (...parts: ReactNode[]): ReactNode =>
  parts
    .filter((p) => p !== false && p !== '' && p !== undefined)
    .map((p, i) => (
      <Fragment key={i}>
        {i > 0 && <FactDot />}
        {p}
      </Fragment>
    ))

const ACCEPTED: Record<ScheduleAction, (n: CardNote) => ReactNode> = {
  create: (n) =>
    dotted(
      <>
        Scheduled <b>{n.name}</b>
      </>,
      n.firstAt !== undefined && `first run ${relClock(n.firstAt, Date.now())}`
    ),
  update: (n) =>
    dotted(
      <>
        Changed <b>{n.name}</b>
      </>,
      n.summary && inLine(n.summary)
    ),
  delete: (n) =>
    dotted(
      <>
        Deleted <b>{n.name}</b>
      </>,
      'its runs are kept'
    ),
  repeat: (n) => dotted(`Repeating ${inLine(n.summary ?? '')}`, <b>{clipPrompt(n.name)}</b>)
}

const DECLINED: Record<ScheduleAction, (n: CardNote) => ReactNode> = {
  create: (n) => dotted('Not scheduled', <b>{n.name}</b>),
  update: (n) => dotted('Not changed', <b>{n.name}</b>),
  delete: (n) => (
    <>
      Kept <b>{n.name}</b>
    </>
  ),
  repeat: (n) => dotted('Not repeated', <b>{clipPrompt(n.name)}</b>)
}

const EDITING = {
  schedule: (name: string): ReactNode => dotted('Opened in the schedule form', <b>{name}</b>),
  repeat: (name: string): ReactNode => dotted('Opened in the repeat form', <b>{clipPrompt(name)}</b>)
}

const EXPIRED_TIP = 'Nobody answered in 45 minutes'
const AT_ONCE_TIP = 'Unattended: asks take the safe answer'
const QUESTION_TIP = 'Unattended: the agent was told'
const BYPASS_TIP = 'Repeats can’t run in Bypass'

function cardLine(n: CardNote): NoteLine {
  if (n.outcome === 'accepted')
    return { body: ACCEPTED[n.action](n), openTask: n.action === 'create' ? n.taskId : undefined }
  if (n.outcome === 'edit') return { body: EDITING[n.action === 'repeat' ? 'repeat' : 'schedule'](n.name) }
  const declined = DECLINED[n.action](n)
  return n.outcome === 'no-answer' ? { body: dotted(declined, 'no answer'), tip: EXPIRED_TIP } : { body: declined }
}

const timed = (at: number): ReactNode => <span data-tip={absoluteTime(at)}>{formatClock(at)}</span>

const EXPIRED: Record<ExpiredCard, (label: string, at: number) => ReactNode> = {
  permission: (label, at) => dotted('Denied', 'no answer', <code>{label}</code>, timed(at)),
  send: (label, at) =>
    dotted(
      <>
        Not sent to <b>{label}</b>
      </>,
      'no answer',
      timed(at)
    ),
  start: (label) => dotted('Not started', <b>{label}</b>, 'no answer'),
  elicitation: (label) =>
    dotted(
      <>
        Sign-in to <b>{label}</b> skipped
      </>,
      'no answer'
    ),
  question: (label, at) => dotted('Unanswered', <span className="x">{`“${label}”`}</span>, timed(at)),
  schedule: (label) => dotted('Not scheduled', <b>{label}</b>, 'no answer')
}

function expiredTip(card: ExpiredCard, immediate: boolean | undefined): string {
  if (card === 'question') return QUESTION_TIP
  return immediate ? AT_ONCE_TIP : EXPIRED_TIP
}

function endedLine(n: Extract<ScheduleNote, { kind: 'repeat-ended' }>, at: number, agent: string): NoteLine {
  const again = { prompt: n.prompt, when: n.when }
  switch (n.why) {
    case 'expired':
      return {
        body: dotted('Repeat ended after 7 days', <b>{clipPrompt(n.prompt)}</b>),
        again: { label: 'Repeat again', ...again }
      }
    case 'archived':
      return { body: 'Repeat ended: session archived', again: { label: 'Repeat again', ...again } }
    case 'bypass':
      return {
        body: 'Repeat stopped: this session is in Bypass',
        tip: BYPASS_TIP,
        again: { label: 'Restart', ...again }
      }
    case 'agent':
      return { body: dotted('Stopped repeating', timed(at)), tip: `${agent} ended it` }
  }
}

function repeatingLine(n: Extract<ScheduleNote, { kind: 'repeating' }>): NoteLine {
  const asked = n.roundedFrom
  const every = asked === undefined ? inLine(n.summary) : `every ${MIN_INTERVAL_MIN} min, the shortest`
  const tip = asked === undefined ? undefined : `Rounded up from ${asked} minute${asked === 1 ? '' : 's'}`
  return {
    body: dotted(`Repeating ${every}`, <b>{clipPrompt(n.prompt)}</b>),
    tip
  }
}

function noteLine(note: ScheduleNote, at: number, agent: string): NoteLine {
  switch (note.kind) {
    case 'card':
      return cardLine(note)
    case 'repeating':
      return repeatingLine(note)
    case 'loop-usage':
      return {
        body: (
          <>
            /loop needs a prompt, like <code>/loop 10m check CI</code>
          </>
        )
      }
    case 'repeat-ended':
      return endedLine(note, at, agent)
    case 'repeat-refused':
      return {
        body: 'Repeat not started: this session is in Bypass',
        tip: BYPASS_TIP,
        again: { label: 'Set it up', prompt: note.prompt, when: note.when }
      }
    case 'expired':
      return { body: EXPIRED[note.card](note.label, at), tip: expiredTip(note.card, note.immediate) }
  }
}

export function ScheduleNoteRow({ note, at }: { note: ScheduleNote; at: number }) {
  const line = noteLine(note, at, ENGINE_NAME[useThreadEngine()])
  return (
    <div className={`perm-note sch-rec${note.kind === 'expired' ? ' exp' : ''}`} data-tip={line.tip}>
      <ScheduleClock />
      <span className="nr-t">
        {line.body}
        {line.again && <AgainAction again={line.again} />}
      </span>
      {line.openTask && <OpenTask taskId={line.openTask} />}
    </div>
  )
}

function AgainAction({ again }: { again: Again }) {
  const sessionId = useThreadSession()
  const openScheduleForm = useStore((s) => s.openScheduleForm)
  const open = (): void => {
    log('schedule-note-again', { sid: sessionId, label: again.label })
    openScheduleForm({
      prompt: again.prompt,
      when: again.when,
      target: { kind: 'session', sessionId: asSessionId(sessionId) }
    })
  }
  return (
    <>
      <FactDot />
      <button type="button" className="act" onClick={open}>
        {again.label}
      </button>
    </>
  )
}

function OpenTask({ taskId }: { taskId: string }) {
  const listed = useStore((s) => s.schedules.some((t) => t.id === taskId))
  const openSchedules = useStore((s) => s.openSchedules)
  if (!listed) return null
  return (
    <button type="button" className="open" onClick={() => openSchedules(taskId)}>
      open ↦
    </button>
  )
}
