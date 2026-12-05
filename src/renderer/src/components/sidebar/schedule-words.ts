// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduleView, Session } from '@shared/protocol'
import { taskHasProblem } from '../../store/schedule-selectors'
import { dayClock, inLine, nextWords } from '../schedules/when-words'
import { plural } from '../lib/plural'

export const nextInLine = (ms: number, now = Date.now()): string => nextWords(ms, now)

export function repeatWords(repeat: ScheduleView, now = Date.now()): string {
  return repeat.when.kind === 'once' ? `at ${nextInLine(repeat.when.at, now)}` : inLine(repeat.frequency.summary)
}

const fullUnits = (words: string): string => words.replace(/\b(\d+) min\b/, (_, n: string) => plural(Number(n), 'minute'))

const repeatPhrase = (repeat: ScheduleView): string =>
  `${repeat.when.kind === 'once' ? 'sends' : 'repeats'} ${fullUnits(repeatWords(repeat))}`

export function repeatTip(repeat: ScheduleView): string {
  const phrase = repeatPhrase(repeat)
  return phrase[0]!.toUpperCase() + phrase.slice(1)
}

export const repeatChipTip = repeatTip

export function runWhen(task: ScheduleView, session: Session): number {
  return task.runs.find((r) => r.id === session.scheduledRun?.runId)?.scheduledFor ?? session.createdAt
}

export function runName(task: ScheduleView | undefined, session: Session, now = Date.now()): string | undefined {
  return task && session.title === task.name ? dayClock(runWhen(task, session), now) : undefined
}

export function scheduledTip(waiting: number, schedules: readonly ScheduleView[]): string {
  const problems = schedules.filter(taskHasProblem)
  const failed = problems.filter((t) => t.runs.find((r) => r.outcome !== 'running')?.outcome === 'failed').length
  const notStarted = problems.length - failed
  return [
    waiting ? `${plural(waiting, 'run')} need${waiting === 1 ? 's' : ''} you` : '',
    notStarted ? `${plural(notStarted, 'task')} didn’t start` : '',
    failed ? `${plural(failed, 'task')} failed` : ''
  ]
    .filter(Boolean)
    .join(' · ')
}

export function quitScheduledLine(n: number): string {
  return `${plural(n, 'schedule')} won’t run until you reopen`
}

export function quitScheduledTip(schedules: readonly ScheduleView[], sessions: readonly Session[]): string {
  const names = schedules
    .filter((t) => t.enabled && t.nextFireAt !== null)
    .map((t) => {
      if (t.target.kind === 'new-session') return t.name
      const sid = t.target.sessionId
      return `the repeat in ${sessions.find((s) => s.id === sid)?.title ?? 'a session'}`
    })
  return names.join(' · ')
}
