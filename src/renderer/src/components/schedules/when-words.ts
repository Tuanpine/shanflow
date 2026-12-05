// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { formatClock } from '@shared/schedule-time'

const DAY_MS = 86_400_000
const NEAR_DAYS = 6
const MIN_MS = 60_000
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const RELATIVE: Record<number, string> = { [-1]: 'Yesterday', 0: 'Today', 1: 'Tomorrow' }

const startOfDay = (ms: number): number => new Date(ms).setHours(0, 0, 0, 0)

const dayOffset = (ms: number, now: number): number => Math.round((startOfDay(ms) - startOfDay(now)) / DAY_MS)

const PHRASE_LEAD = /^(Every|Hourly|Daily|Weekdays|Custom|Once)\b/

export function inLine(summary: string): string {
  return PHRASE_LEAD.test(summary) ? summary[0]!.toLowerCase() + summary.slice(1) : summary
}

export const weekdayClock = (ms: number): string => `${DAY_SHORT[new Date(ms).getDay()]} ${formatClock(ms)}`

export function dateWords(ms: number): string {
  const d = new Date(ms)
  return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`
}

export function dayWord(ms: number, now: number): string {
  const off = dayOffset(ms, now)
  if (RELATIVE[off]) return RELATIVE[off]
  return Math.abs(off) <= NEAR_DAYS ? (DAY_SHORT[new Date(ms).getDay()] ?? '') : dateWords(ms)
}

export const dayDateWords = (ms: number, now: number): string =>
  RELATIVE[dayOffset(ms, now)] ?? `${DAY_SHORT[new Date(ms).getDay()]}, ${dateWords(ms)}`

export const dayClock = (ms: number, now: number): string => `${dayWord(ms, now)} ${formatClock(ms)}`

export function dueWords(ms: number, now: number): string {
  if (Math.abs(dayOffset(ms, now)) <= NEAR_DAYS) return dayClock(ms, now)
  return `${DAY_SHORT[new Date(ms).getDay()]} ${dateWords(ms)}`
}

const lowerRelative = (word: string): string => (Object.values(RELATIVE).includes(word) ? word.toLowerCase() : word)

const relDay = (ms: number, now: number): string => lowerRelative(dayWord(ms, now))

export const echoDay = (ms: number, now: number): string => (dayOffset(ms, now) <= NEAR_DAYS ? relDay(ms, now) : dayDateWords(ms, now))

export const atWords = (ms: number, now: number): string => `${relDay(ms, now)} at ${formatClock(ms)}`

export const relClock = (ms: number, now: number): string => `${relDay(ms, now)} ${formatClock(ms)}`

export const nextWords = (ms: number, now: number): string => (dayOffset(ms, now) === 0 ? formatClock(ms) : relClock(ms, now))

export const nextRunWords = (ms: number, now: number): string => (dayOffset(ms, now) === 0 ? formatClock(ms) : atWords(ms, now))

export const onceWords = (at: number, now: number): string => `Once, ${atWords(at, now)}`

export function durWords(ms: number): string {
  const min = Math.max(1, Math.round(ms / MIN_MS))
  const h = Math.floor(min / 60)
  if (!h) return `${min}m`
  return min % 60 ? `${h}h ${min % 60}m` : `${h}h`
}

export const firstLine = (text: string): string => text.trim().split('\n')[0]?.trim() ?? ''
