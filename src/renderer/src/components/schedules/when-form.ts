// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduleWhen } from '@shared/protocol'
import { biweeklyFrom, firesBetween, formatClock, nextFire, presetCron, presetOf, REPEAT_LIFETIME_MS, validateWhen, weeklyOf } from '@shared/schedule-time'
import { clockOf, dateOf, localMs, pad, timeOf, weekStart } from './when-calendar'
import { dateWords, dayDateWords, echoDay, nextWords } from './when-words'

export { clockOf, monthGrid, weekDays, weekStart } from './when-calendar'

export type WhenChoice = 'once' | 'every' | 'daily' | 'weekdays' | 'weekly' | 'biweekly' | 'monthly'

export interface WhenFields {
  choice: WhenChoice | 'custom' | null
  date: string
  time: string
  minutes: number
  days: number[]
  mday: number
}

export const CHOICE_GROUPS: { value: WhenChoice; label: string }[][] = [
  [
    { value: 'once', label: 'Once' },
    { value: 'every', label: 'Every' }
  ],
  [
    { value: 'daily', label: 'Daily' },
    { value: 'weekdays', label: 'Weekdays' }
  ],
  [
    { value: 'weekly', label: 'Weekly' },
    { value: 'biweekly', label: 'Every 2 weeks' },
    { value: 'monthly', label: 'Monthly' }
  ]
]

export const SESSION_OFF_WHY = 'Session schedules end after 7 days'
export const offInSession = (choice: WhenChoice): boolean => choice === 'biweekly' || choice === 'monthly'

const NEW_SESSION_STEPS = [60, 120, 180, 240, 360, 720]
const SESSION_STEPS = [5, 10, 15, 30, 60, 120, 240, 720]
const HOUR_MIN = 60
const QUARTER_MIN = 15
const DAY_MIN = 24 * HOUR_MIN
const SESSION_EVERY = 10
const DEFAULT_TIME = '09:00'
const MONDAY = 1
const FIRST_OF_MONTH = 1
const LAST_QUARTER = 45
const QUARTERS = [0, 15, 30, 45]

export const intervalsFor = (inSession: boolean): number[] => (inSession ? SESSION_STEPS : NEW_SESSION_STEPS)

export function intervalLabel(minutes: number): string {
  if (minutes < HOUR_MIN) return `${minutes} min`
  const h = minutes / HOUR_MIN
  return h === 1 ? '1 hour' : `${h} hours`
}

function baseFields(inSession: boolean, now: number): WhenFields {
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const minutes = inSession ? SESSION_EVERY : HOUR_MIN
  return { choice: 'custom', date: dateOf(tomorrow.getTime()), time: DEFAULT_TIME, minutes, days: [MONDAY], mday: FIRST_OF_MONTH }
}

function biweeklyFields(base: WhenFields, expr: string): WhenFields {
  const weekly = weeklyOf(expr)
  return weekly ? { ...base, choice: 'biweekly', time: clockOf(weekly.hour, weekly.minute), days: weekly.days } : base
}

export function fieldsOf(when: ScheduleWhen, inSession: boolean, now: number): WhenFields {
  const base = baseFields(inSession, now)
  if (when.kind === 'once') return { ...base, choice: 'once', date: dateOf(when.at), time: timeOf(when.at) }
  if (when.kind === 'every')
    return intervalsFor(inSession).includes(when.minutes) ? { ...base, choice: 'every', minutes: when.minutes } : base
  if (when.kind === 'biweekly') return biweeklyFields(base, when.expr)
  const preset = presetOf(when.expr)
  if (!preset || preset.kind === 'hourly' || (inSession && preset.kind === 'monthly')) return base
  const time = clockOf(preset.hour, preset.minute)
  if (preset.kind === 'monthly') return { ...base, choice: 'monthly', time, mday: preset.day }
  return preset.kind === 'weekly' ? { ...base, choice: 'weekly', time, days: preset.days } : { ...base, choice: preset.kind, time }
}

function nearestInSession(fields: WhenFields, now: number): WhenFields {
  if (fields.choice === 'biweekly') return { ...fields, choice: 'weekly' }
  if (fields.choice !== 'monthly') return fields
  const { hour, minute } = clockParts(fields.time)
  const at = nextFire({ kind: 'cron', expr: presetCron({ kind: 'monthly', day: fields.mday, hour, minute }) }, now, now)
  return at === null ? fields : { ...fields, choice: 'once', date: dateOf(at), time: timeOf(at) }
}

export function forTarget(fields: WhenFields, inSession: boolean, now: number): WhenFields {
  const moved = inSession ? nearestInSession(fields, now) : fields
  if (moved.choice !== 'every') return { ...moved, minutes: inSession ? SESSION_EVERY : HOUR_MIN }
  const steps = intervalsFor(inSession)
  return steps.includes(moved.minutes) ? moved : { ...moved, minutes: steps.find((m) => m >= moved.minutes) ?? HOUR_MIN }
}

const clockParts = (time: string): { hour: number; minute: number } => {
  const [h = '9', m = '0'] = time.split(':')
  return { hour: Number(h), minute: Number(m) }
}

const TYPED_TIME = /^(\d{1,2})(?:[:.]?(\d{2}))?(am?|pm?)?$/

export function parseTime(text: string): string | null {
  const m = TYPED_TIME.exec(text.trim().toLowerCase().replace(/\s+/g, ''))
  if (!m) return null
  let hour = Number(m[1])
  const minute = Number(m[2] ?? 0)
  if (m[3]) {
    if (hour < 1 || hour > 12) return null
    hour = (hour % 12) + (m[3].startsWith('p') ? 12 : 0)
  }
  return hour > 23 || minute > 59 ? null : clockOf(hour, minute)
}

export function stepTime(time: string, dir: 1 | -1): string {
  const { hour, minute } = clockParts(time)
  const min = hour * HOUR_MIN + minute
  const quarter = dir === 1 ? Math.floor(min / QUARTER_MIN) + 1 : Math.ceil(min / QUARTER_MIN) - 1
  const to = (quarter * QUARTER_MIN + DAY_MIN) % DAY_MIN
  return clockOf(Math.floor(to / HOUR_MIN), to % HOUR_MIN)
}

export function uses24Hour(): boolean {
  const cycle = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle
  return cycle === 'h23' || cycle === 'h24'
}

export function timeLabel(time: string): string {
  if (uses24Hour()) return time
  const { hour, minute } = clockParts(time)
  return formatClock(new Date(2000, 0, 1, hour, minute).getTime())
}

export interface Tile {
  value: number
  label: string
  past: boolean
}

const gone = (date: string | null, hour: number, minute: number, now: number): boolean =>
  date === dateOf(now) && localMs(date, clockOf(hour, minute)) <= now

export function hourTiles(date: string | null, now: number): Tile[] {
  const h24 = uses24Hour()
  return Array.from({ length: 24 }, (_, h) => ({ value: h, label: h24 ? pad(h) : String(h % 12 || 12), past: gone(date, h, LAST_QUARTER, now) }))
}

export function minuteTiles(date: string | null, time: string, now: number): Tile[] {
  const { hour } = clockParts(time)
  return QUARTERS.map((m) => ({ value: m, label: `:${pad(m)}`, past: gone(date, hour, m, now) }))
}

export function bumpPastToday(fields: WhenFields, now: number): WhenFields {
  if (fields.choice !== 'once' || fields.date !== dateOf(now) || localMs(fields.date, fields.time) > now) return fields
  const next = new Date(now)
  next.setMinutes((Math.floor(next.getMinutes() / QUARTER_MIN) + 1) * QUARTER_MIN, 0, 0)
  return { ...fields, date: dateOf(next.getTime()), time: timeOf(next.getTime()) }
}

export const dateLabel = (date: string, now: number): string => dayDateWords(localMs(date, '00:00'), now)

function biweeklyOf(expr: string, kept: ScheduleWhen, now: number): ScheduleWhen | null {
  const from = kept.kind === 'biweekly' && kept.expr === expr ? kept.from : biweeklyFrom(expr, now, weekStart())
  return from === null ? null : { kind: 'biweekly', expr, from }
}

export function whenOf(fields: WhenFields, kept: ScheduleWhen, now: number): ScheduleWhen | null {
  const { hour, minute } = clockParts(fields.time)
  const weekly = (): string => presetCron({ kind: 'weekly', days: fields.days, hour, minute })
  switch (fields.choice) {
    case 'custom':
      return kept
    case null:
      return null
    case 'once':
      return { kind: 'once', at: localMs(fields.date, fields.time) }
    case 'every':
      return { kind: 'every', minutes: fields.minutes }
    case 'weekly':
      return { kind: 'cron', expr: weekly() }
    case 'biweekly':
      return biweeklyOf(weekly(), kept, now)
    case 'monthly':
      return { kind: 'cron', expr: presetCron({ kind: 'monthly', day: fields.mday, hour, minute }) }
    default:
      return { kind: 'cron', expr: presetCron({ kind: fields.choice, hour, minute }) }
  }
}

export interface EchoInput {
  when: ScheduleWhen
  inSession: boolean
  now: number
  next?: number | null | undefined
  endsAt?: number | undefined
}

export interface Echo {
  text: string
  warn?: boolean
}

const startWords = (when: ScheduleWhen, ms: number, now: number): string => (when.kind === 'every' ? nextWords(ms, now) : echoDay(ms, now))

const nextStart = (when: ScheduleWhen, ms: number, now: number): string => (dateOf(ms) === dateOf(now) ? formatClock(ms) : startWords(when, ms, now))

export function echoOf(input: EchoInput): Echo | null {
  const { when, inSession, now } = input
  const end = input.endsAt ?? now + REPEAT_LIFETIME_MS
  const ends = inSession ? ` · ends ${dateWords(end)}` : ''
  if (input.next !== undefined) return input.next === null || when.kind === 'once' ? null : { text: `Next ${nextStart(when, input.next, now)}${ends}` }
  const problem = validateWhen(when, now)
  if (problem) return { text: problem, warn: true }
  const fires = firesBetween(when, now, inSession ? end : Infinity, now, 2)
  const [first] = fires
  if (first === undefined) return inSession ? { text: `No run before it ends ${dateWords(end)}`, warn: true } : null
  if (when.kind === 'once') return null
  if (inSession && fires.length === 1) return { text: `Runs once: ${echoDay(first, now)}` }
  return { text: inSession ? `First ${startWords(when, first, now)}${ends}` : `First run ${startWords(when, first, now)}` }
}

const NAME_WORDS = 5
const TRAILING = new Set(['a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'with'])

export function suggestName(prompt: string): string {
  const words = (prompt.trim().split('\n')[0] ?? '').split(/\s+/).filter(Boolean).slice(0, NAME_WORDS)
  while (words.length > 1 && TRAILING.has((words[words.length - 1] ?? '').toLowerCase())) words.pop()
  const name = words.join(' ').replace(/[.,;:!?…]+$/, '')
  return name.charAt(0).toUpperCase() + name.slice(1)
}
