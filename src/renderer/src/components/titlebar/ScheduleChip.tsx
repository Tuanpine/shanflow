// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo } from 'react'
import type { ScheduleView } from '@shared/protocol'
import { useStore } from '../../store'
import { repeatsOf, taskOfRun } from '../../store/schedule-selectors'
import { ScheduleClock } from '../icons'
import { useAppPopover } from '../lib/overlay/useAppPopover'
import { draftOf } from '../schedules/schedule-actions'
import { dateWords } from '../schedules/when-words'
import { nextInLine, repeatChipTip, repeatWords } from '../sidebar/schedule-words'
import { trace } from '../lib/trace'
import { FactDot } from '../lib/FactDot'

const log = trace('app')

function Switch({ on, label, onFlip }: { on: boolean; label: string; onFlip: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch${on ? ' on' : ''}`} onClick={onFlip}>
      <i />
    </button>
  )
}

function scheduleActs(t: ScheduleView, close: () => void) {
  const s = useStore.getState()
  return {
    flip: () => {
      log('schedule-pop', { action: t.enabled ? 'pause' : 'resume', taskId: t.id })
      void s.setScheduleEnabled(t.id, !t.enabled)
    },
    edit: () => {
      close()
      log('schedule-pop', { action: 'edit', taskId: t.id })
      s.openScheduleForm(draftOf(t), t.id)
    },
    allRuns: () => {
      close()
      log('schedule-pop', { action: 'allRuns', taskId: t.id })
      s.openSchedules(t.id)
    },
    stop: () => {
      close()
      log('schedule-pop', { action: 'stop', taskId: t.id })
      void s.deleteSchedule(t.id)
    }
  }
}

export function TaskSection({ task, close }: { task: ScheduleView; close: () => void }) {
  const acts = scheduleActs(task, close)
  return (
    <div className="sp-sec">
      <div className="sp-head">
        <b>{task.name}</b>
        <Switch on={task.enabled} label={`${task.name} is ${task.enabled ? 'on' : 'paused'}`} onFlip={acts.flip} />
      </div>
      <div className="sp-line">
        {task.frequency.summary}
        {task.enabled && task.nextFireAt !== null && (
          <span className="x">
            <FactDot />
            next {nextInLine(task.nextFireAt)}
          </span>
        )}
      </div>
      <div className="sp-acts">
        <button type="button" className="btn" onClick={acts.edit}>
          Edit…
        </button>
        <button type="button" className="sp-link" onClick={acts.allRuns}>
          All runs ↦
        </button>
      </div>
    </div>
  )
}

export function RepeatSection({ repeat, close }: { repeat: ScheduleView; close: () => void }) {
  const acts = scheduleActs(repeat, close)
  const next = repeat.enabled && repeat.nextFireAt !== null ? `Next ${nextInLine(repeat.nextFireAt)}` : ''
  return (
    <div className="sp-sec">
      <div className="sp-head">
        <b>{repeat.frequency.summary}</b>
        <Switch on={repeat.enabled} label={`Repeat is ${repeat.enabled ? 'on' : 'paused'}`} onFlip={acts.flip} />
      </div>
      <div className="sp-q">{repeat.prompt}</div>
      <div className="sp-line">
        {next}
        {repeat.expiresAt !== undefined && (
          <span className="x">
            {next ? (
              <>
                <FactDot />
                ends{' '}
              </>
            ) : (
              'Ends '
            )}
            {dateWords(repeat.expiresAt)}
          </span>
        )}
      </div>
      <div className="sp-acts">
        <button type="button" className="btn" onClick={acts.edit}>
          Edit…
        </button>
        <button type="button" className="btn danger" onClick={acts.stop}>
          Stop
        </button>
      </div>
    </div>
  )
}

export function RunChip() {
  const pop = useAppPopover<HTMLSpanElement>()
  const task = useStore((s) =>
    s.view === 'session' ? taskOfRun(s.schedules, s.sessions.find((x) => x.id === s.activeId)) : undefined
  )
  const asked = useStore((s) => task !== undefined && s.scheduleRunPopFor === task.id)
  const setOpen = pop.setOpen
  useEffect(() => {
    if (!asked) return
    setOpen(true)
    useStore.setState({ scheduleRunPopFor: null })
  }, [asked, setOpen])
  if (!task) return null
  return (
    <>
      <span className="sched-wrap lead no-drag" ref={pop.ref}>
        <button
          type="button"
          className="sched-chip"
          aria-haspopup="dialog"
          aria-expanded={pop.open}
          data-tip={`Scheduled task “${task.name}”`}
          onClick={pop.toggle}
        >
          <ScheduleClock className="ck" />
          <span className="sc-t">{task.name}</span>
        </button>
        {pop.open && (
          <div className="sched-pop" role="dialog" aria-label="This run’s schedule">
            <TaskSection task={task} close={pop.close} />
          </div>
        )}
      </span>
      <span className="tb-sep" aria-hidden="true">
        /
      </span>
    </>
  )
}

const soonestFirst = (a: ScheduleView, b: ScheduleView): number => (a.nextFireAt ?? Infinity) - (b.nextFireAt ?? Infinity)

export function RepeatChip() {
  const pop = useAppPopover<HTMLSpanElement>()
  const sessionId = useStore((s) => (s.view === 'session' ? s.activeId : null))
  const schedules = useStore((s) => s.schedules)
  const repeats = useMemo(
    () => (sessionId ? repeatsOf(schedules, sessionId).sort(soonestFirst) : []),
    [schedules, sessionId]
  )
  const first = repeats[0]
  const asked = useStore((s) => s.schedulePopFor !== null && s.schedulePopFor === sessionId)
  const setOpen = pop.setOpen
  useEffect(() => {
    if (!asked || !first) return
    setOpen(true)
    useStore.setState({ schedulePopFor: null })
  }, [asked, first, setOpen])
  if (!first) return null
  return (
    <span className="sched-wrap no-drag" ref={pop.ref}>
      <button
        type="button"
        className="sched-chip"
        aria-haspopup="dialog"
        aria-expanded={pop.open}
        data-tip={repeatChipTip(first)}
        onClick={pop.toggle}
      >
        <ScheduleClock className="ck" />
        <span className="sc-t">{repeatWords(first)}</span>
      </button>
      {pop.open && (
        <div className="sched-pop" role="dialog" aria-label="This session’s repeat">
          {repeats.map((r) => (
            <RepeatSection key={r.id} repeat={r} close={pop.close} />
          ))}
        </div>
      )}
    </span>
  )
}
