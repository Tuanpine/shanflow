// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FireReason, ScheduledRun, ScheduledTask, ScheduleWhen, UserNest } from '@shared/protocol'

export type ScheduledNest = Extract<UserNest, { kind: 'scheduled' }>
type RunSlot = Pick<ScheduledRun, 'scheduledFor' | 'reason'>

const MINUTE = 60_000
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const REASON_WORDS: Record<FireReason, string> = {
  scheduled: 'due',
  'catch-up': 'catch-up for the missed run due',
  'run-now': 'started on request at'
}
const STAMP = String.raw`\w{3} \d{4}-\d{2}-\d{2} \d{2}:\d{2} [+-]\d{2}:\d{2}`
const HEAD_RE = new RegExp(
  String.raw`^↻ (.*) \((task|repeat) id (\S+)(?:, run \d+)?\), (${Object.values(REASON_WORDS).join('|')}) (${STAMP}):$`
)
const TASK_WHAT_RE = /^Scheduled run of "(.*)"$/
const TASK_TAIL_HEAD = '(The app started this run from a schedule the user saved; nobody typed it just now.'
const TASK_TAIL =
  `${TASK_TAIL_HEAD} Nobody is watching live: questions can't be answered, and a request that needs an answer is ` +
  'declined after 45 minutes. This run starts fresh, with no memory of earlier runs. A short closing summary of what ' +
  "you did, what you found and what needs the user is what they'll read first.)"
const REPEAT_TAIL_HEAD = '(The app sent this from a schedule saved for this session; nobody typed it just now.'
const REPEAT_TAIL =
  `${REPEAT_TAIL_HEAD} Nobody may be watching live: questions get no answer, and a request that needs an answer is ` +
  'declined after 45 minutes.)'

export const sendsUnframed = (prompt: string): boolean => prompt.trimStart().startsWith('/')

const pad = (n: number): string => String(n).padStart(2, '0')
const oneLine = (s: string): string => s.replace(/\s+/g, ' ').trim()

function stamp(ms: number): string {
  const d = new Date(ms)
  const off = -d.getTimezoneOffset()
  const offset = `${off < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return `${DAYS[d.getDay()]} ${date} ${pad(d.getHours())}:${pad(d.getMinutes())} ${offset}`
}

function parseStamp(text: string): number {
  const [, date, time, offset] = text.split(' ')
  return Date.parse(`${date}T${time}${offset}`)
}

const plural = (n: number, unit: string): string => `${n} ${unit}${n === 1 ? '' : 's'}`

function cadence(when: ScheduleWhen): string {
  switch (when.kind) {
    case 'once':
      return 'Reminder set for this session'
    case 'cron':
    case 'biweekly':
      return `Repeat in this session, on the cron schedule "${when.expr}" (local time)`
    case 'every': {
      const m = when.minutes
      const every = m % 1440 === 0 ? plural(m / 1440, 'day') : m % 60 === 0 ? plural(m / 60, 'hour') : plural(m, 'minute')
      return `Repeat in this session, every ${every}`
    }
  }
}

export function scheduledNest(task: Pick<ScheduledTask, 'id' | 'name'>, run: RunSlot, repeat: boolean): ScheduledNest {
  const scheduledFor = Math.floor(run.scheduledFor / MINUTE) * MINUTE
  return { kind: 'scheduled', taskId: task.id, taskName: repeat ? '' : oneLine(task.name), scheduledFor, reason: run.reason, repeat }
}

const dueWords = (run: RunSlot): string => `${REASON_WORDS[run.reason]} ${stamp(run.scheduledFor)}`

export function buildRunFrame(task: Pick<ScheduledTask, 'id' | 'name' | 'prompt'>, run: RunSlot): string {
  const head = `↻ Scheduled run of "${scheduledNest(task, run, false).taskName}" (task id ${task.id}), ${dueWords(run)}:`
  return [head, task.prompt.trim(), TASK_TAIL].join('\n\n')
}

export function buildRepeatFrame(task: Pick<ScheduledTask, 'id' | 'prompt' | 'when'>, run: RunSlot, runNumber?: number): string {
  const counted = runNumber === undefined ? '' : `, run ${runNumber}`
  const head = `↻ ${cadence(task.when)} (repeat id ${task.id}${counted}), ${dueWords(run)}:`
  return [head, task.prompt.trim(), REPEAT_TAIL].join('\n\n')
}

const REASON_OF = new Map(Object.entries(REASON_WORDS).map(([reason, words]) => [words, reason as FireReason]))

export function parseScheduledPrompt(text: string): { prompt: string; nest: ScheduledNest } | undefined {
  const eol = text.indexOf('\n')
  const head = eol < 0 ? null : HEAD_RE.exec(text.slice(0, eol))
  if (!head) return undefined
  const [, what = '', kind, taskId = '', words = '', at = ''] = head
  const repeat = kind === 'repeat'
  const taskName = repeat ? '' : TASK_WHAT_RE.exec(what)?.[1]
  const reason = REASON_OF.get(words)
  const end = text.lastIndexOf(`\n\n${repeat ? REPEAT_TAIL_HEAD : TASK_TAIL_HEAD}`)
  if (taskName === undefined || !reason || end <= eol) return undefined
  return { prompt: text.slice(eol + 2, end), nest: { kind: 'scheduled', taskId, taskName, scheduledFor: parseStamp(at), reason, repeat } }
}
