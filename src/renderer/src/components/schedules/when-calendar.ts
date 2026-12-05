// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const WEEK_DAYS = 7
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const pad = (n: number): string => String(n).padStart(2, '0')
export const clockOf = (hour: number, minute: number): string => `${pad(hour)}:${pad(minute)}`

export const dateOf = (ms: number): string => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export const timeOf = (ms: number): string => {
  const d = new Date(ms)
  return clockOf(d.getHours(), d.getMinutes())
}
export const localMs = (date: string, time: string): number => new Date(`${date}T${time}`).getTime()

export interface CalDay {
  date: string
  day: number
  inMonth: boolean
  past: boolean
  today: boolean
}

export function monthGrid(year: number, month: number, now: number, start: number): CalDay[][] {
  const today = dateOf(now)
  const lead = (new Date(year, month, 1).getDay() - start + WEEK_DAYS) % WEEK_DAYS
  const weeks = Math.ceil((lead + new Date(year, month + 1, 0).getDate()) / WEEK_DAYS)
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: WEEK_DAYS }, (_, i) => {
      const d = new Date(year, month, 1 - lead + w * WEEK_DAYS + i)
      const date = dateOf(d.getTime())
      return { date, day: d.getDate(), inMonth: d.getMonth() === month, past: date < today, today: date === today }
    })
  )
}

type WeekInfo = { firstDay: number }
type LocaleWeek = Intl.Locale & { getWeekInfo?: () => WeekInfo; weekInfo?: WeekInfo }

export function weekStart(): number {
  const locale = new Intl.Locale(new Intl.DateTimeFormat().resolvedOptions().locale) as LocaleWeek
  return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 0) % WEEK_DAYS
}

export interface WeekDay {
  day: number
  short: string
  long: string
}

export const weekDays = (start: number): WeekDay[] =>
  Array.from({ length: WEEK_DAYS }, (_, i) => {
    const day = (start + i) % WEEK_DAYS
    const long = DAY_LONG[day] ?? ''
    return { day, short: long.charAt(0), long }
  })
