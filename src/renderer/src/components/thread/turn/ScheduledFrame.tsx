// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState, type ReactElement } from 'react'
import type { UserNest } from '@shared/protocol'
import { formatClock } from '@shared/schedule-time'
import { absoluteTime, useStore, type ThreadItem } from '../../../store'
import { ScheduleClock } from '../../icons'
import { trace } from '../../lib/trace'
import { FactDot } from '../../lib/FactDot'
import { weekdayClock } from '../../schedules/when-words'

const log = trace('thread')

type ScheduledNest = Extract<UserNest, { kind: 'scheduled' }>
type UserItem = Extract<ThreadItem, { role: 'user' }>

function dueWords(nest: ScheduledNest): string {
  if (nest.reason === 'run-now') return 'run now'
  return nest.reason === 'catch-up' ? `catch-up for ${weekdayClock(nest.scheduledFor)}` : formatClock(nest.scheduledFor)
}

function frameTip(nest: ScheduledNest, at: number | undefined): string {
  if (nest.reason !== 'catch-up' || at === undefined) return absoluteTime(nest.scheduledFor)
  return `Missed while closed; ran ${absoluteTime(at)}`
}

function openRunPopover(taskId: string): void {
  log('schedule-frame-open', { taskId })
  useStore.getState().openScheduleRun(taskId)
}

export function ScheduledFrame({ nest, at }: { nest: ScheduledNest; at?: number | undefined }) {
  const listed = useStore((s) => !nest.repeat && s.schedules.some((t) => t.id === nest.taskId))
  return (
    <div className="from-tag sched" data-tip={frameTip(nest, at)}>
      <ScheduleClock />
      <span>
        {nest.repeat ? (
          'Repeat'
        ) : listed ? (
          <button type="button" onClick={() => openRunPopover(nest.taskId)}>
            {nest.taskName}
          </button>
        ) : (
          nest.taskName
        )}
        <FactDot />
        {dueWords(nest)}
      </span>
    </div>
  )
}

export function RepeatFold({ item, children }: { item: UserItem; children: ReactElement }) {
  const [open, setOpen] = useState(false)
  if (open || item.nest?.kind !== 'scheduled') return children
  return (
    <div className="turn user-turn rep-turn" data-turn-id={item.id}>
      <button type="button" className="rep-line" data-tip="Show the prompt" aria-expanded={false} onClick={() => setOpen(true)}>
        <ScheduleClock />
        <span>
          Repeat
          <FactDot />
          {formatClock(item.nest.scheduledFor)}
        </span>
      </button>
    </div>
  )
}

export function foldedRepeatIds(items: readonly ThreadItem[]): ReadonlySet<string> {
  const folded = new Set<string>()
  let last: string | undefined
  for (const it of items) {
    if (it.role !== 'user' || it.nest?.kind !== 'scheduled' || !it.nest.repeat) continue
    if (it.text === last) folded.add(it.id)
    last = it.text
  }
  return folded
}
