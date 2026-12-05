// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduleWhen } from './protocol'

export type SchedulePreset =
  | { kind: 'hourly'; minute: number }
  | { kind: 'daily' | 'weekdays'; hour: number; minute: number }
  | { kind: 'weekly'; days: number[]; hour: number; minute: number }
  | { kind: 'monthly'; day: number; hour: number; minute: number }

export const LAST_DAY = 0

interface CronFields {
  minute: string
  hour: string
  dom: string
  month: string
  dow: string
}

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAYS_IN_WEEK = 7
const WEEKDAYS = [1, 2, 3, 4, 5]
const WEEKENDS = [0, 6]
const MIN_PER_HOUR = 60
const MIN_PER_DAY = 1440
const HOURS_PER_DAY = 24
const MONTH_DAY_MAX = 28
const LAST_DAY_FIELD = 'L'
const ORDINAL_SUFFIX = ['th', 'st', 'nd', 'rd']
const CUSTOM_SCHEDULE = 'Custom schedule'

export function presetCron(preset: SchedulePreset): string {
  if (preset.kind === 'hourly') return `${preset.minute} * * * *`
  if (preset.kind === 'monthly') return `${preset.minute} ${preset.hour} ${monthDayField(preset.day)} * *`
  const dow = preset.kind === 'weekly' ? sortedDays(preset.days).join(',') : preset.kind === 'daily' ? '*' : '1-5'
  return `${preset.minute} ${preset.hour} * * ${dow}`
}

export function presetOf(expr: string): SchedulePreset | null {
  const fields = cronFields(expr)
  if (!fields || fields.month !== '*') return null
  if (fields.dom !== '*') return monthlyOf(fields)
  const minute = intIn(fields.minute, 0, 59)
  if (minute === null) return null
  if (fields.hour === '*') return fields.dow === '*' ? { kind: 'hourly', minute } : null
  const hour = intIn(fields.hour, 0, 23)
  const days = dayList(fields.dow)
  if (hour === null || !days) return null
  if (days.length === DAYS_IN_WEEK) return { kind: 'daily', hour, minute }
  if (sameDays(days, WEEKDAYS)) return { kind: 'weekdays', hour, minute }
  return { kind: 'weekly', days, hour, minute }
}

export function describeWhen(when: ScheduleWhen): string {
  if (when.kind === 'once') return `Once, ${DAY_SHORT[new Date(when.at).getDay()]} ${formatClock(when.at)}`
  if (when.kind === 'every') return describeInterval(when.minutes)
  if (when.kind === 'biweekly') return describeBiweekly(when.expr)
  const preset = presetOf(when.expr)
  return preset ? describePreset(preset) : describeCustomCron(when.expr)
}

export function monthDayWords(day: number): string {
  if (day === LAST_DAY) return 'Last day'
  const teen = day >= 11 && day <= 13
  return `${day}${teen ? 'th' : (ORDINAL_SUFFIX[day % 10] ?? 'th')}`
}

const monthDayField = (day: number): string => (day === LAST_DAY ? LAST_DAY_FIELD : String(day))

function monthlyOf(fields: CronFields): SchedulePreset | null {
  const day = fields.dom === LAST_DAY_FIELD ? LAST_DAY : intIn(fields.dom, 1, MONTH_DAY_MAX)
  const hour = intIn(fields.hour, 0, 23)
  const minute = intIn(fields.minute, 0, 59)
  if (day === null || hour === null || minute === null || fields.dow !== '*') return null
  return { kind: 'monthly', day, hour, minute }
}

export function weeklyOf(expr: string): { days: number[]; hour: number; minute: number } | null {
  const fields = cronFields(expr)
  const days = fields?.dom === '*' && fields.month === '*' ? dayList(fields.dow) : null
  const hour = intIn(fields?.hour ?? '', 0, 23)
  const minute = intIn(fields?.minute ?? '', 0, 59)
  return days && hour !== null && minute !== null ? { days, hour, minute } : null
}

function describeBiweekly(expr: string): string {
  const weekly = weeklyOf(expr)
  return weekly ? `Every 2 weeks, ${shortDays(weekly.days)} at ${clockWords(weekly.hour, weekly.minute)}` : CUSTOM_SCHEDULE
}

const shortDays = (days: number[]): string => days.map((d) => DAY_SHORT[d]).join(', ')

export function formatClock(ms: number): string {
  const date = new Date(ms)
  return clockWords(date.getHours(), date.getMinutes())
}

function clockWords(hour: number, minute: number): string {
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

function hourWords(hour: number): string {
  const h = hour % 24
  return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`
}

function describeInterval(minutes: number): string {
  if (minutes % MIN_PER_DAY === 0) return everyUnit(minutes / MIN_PER_DAY, 'day')
  if (minutes % MIN_PER_HOUR === 0) return everyUnit(minutes / MIN_PER_HOUR, 'hour')
  return `Every ${minutes} min`
}

function everyUnit(count: number, unit: string): string {
  return count === 1 ? `Every ${unit}` : `Every ${count} ${unit}s`
}

function describePreset(preset: SchedulePreset): string {
  if (preset.kind === 'hourly')
    return preset.minute === 0 ? 'Hourly' : `Hourly at :${String(preset.minute).padStart(2, '0')}`
  const at = clockWords(preset.hour, preset.minute)
  if (preset.kind === 'monthly') return `Monthly on the ${preset.day === LAST_DAY ? 'last day' : monthDayWords(preset.day)} at ${at}`
  if (preset.kind === 'weekly') return `${weeklyDaysWords(preset.days)} at ${at}`
  return preset.kind === 'daily' ? `Every day at ${at}` : `Weekdays at ${at}`
}

function weeklyDaysWords(days: number[]): string {
  const [only] = days
  return days.length === 1 && only !== undefined ? `${DAY_LONG[only]}s` : shortDays(days)
}

function describeCustomCron(expr: string): string {
  const fields = cronFields(expr)
  if (!fields || fields.dom !== '*' || fields.month !== '*') return CUSTOM_SCHEDULE
  const days = dayList(fields.dow)
  const pace = paceWords(fields)
  if (!days || !pace) return CUSTOM_SCHEDULE
  const scope = [hourWindowWords(fields.hour), daysWords(days)].filter(Boolean).join(' ')
  return scope ? `${pace}, ${scope}` : pace
}

function paceWords(fields: CronFields): string | null {
  const minuteStep = stepOf(fields.minute, MIN_PER_HOUR)
  if (minuteStep !== null && (fields.hour === '*' || rangeIn(fields.hour, 0, 23))) return `Every ${minuteStep} min`
  const hourStep = stepOf(fields.hour, HOURS_PER_DAY)
  if (hourStep !== null && intIn(fields.minute, 0, 59) !== null) return everyUnit(hourStep, 'hour')
  return null
}

function hourWindowWords(hour: string): string {
  const range = rangeIn(hour, 0, 23)
  return range ? `${hourWords(range[0])}–${hourWords(range[1] + 1)}` : ''
}

function daysWords(days: number[]): string {
  if (days.length === DAYS_IN_WEEK) return ''
  if (sameDays(days, WEEKDAYS)) return 'weekdays'
  if (sameDays(days, WEEKENDS)) return 'weekends'
  return shortDays(days)
}

function cronFields(expr: string): CronFields | null {
  const parts = expr.trim().split(/\s+/)
  const [minute, hour, dom, month, dow] = parts
  if (parts.length !== 5 || !minute || !hour || !dom || !month || !dow) return null
  return { minute, hour, dom, month, dow }
}

function intIn(text: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value >= min && value <= max ? value : null
}

function stepOf(field: string, cycle: number): number | null {
  const step = Number(/^\*\/(\d+)$/.exec(field)?.[1])
  return step > 0 && cycle % step === 0 ? step : null
}

function rangeIn(field: string, min: number, max: number): [number, number] | null {
  const [fromText = '', toText = fromText, extra] = field.split('-')
  const from = intIn(fromText, min, max)
  const to = intIn(toText, min, max)
  return extra === undefined && from !== null && to !== null && from <= to ? [from, to] : null
}

function dayList(field: string): number[] | null {
  if (field === '*') return [0, 1, 2, 3, 4, 5, 6]
  const days: number[] = []
  for (const part of field.split(',')) {
    const range = rangeIn(part, 0, 7)
    if (!range) return null
    for (let day = range[0]; day <= range[1]; day++) days.push(day % DAYS_IN_WEEK)
  }
  return sortedDays(days)
}

function sortedDays(days: number[]): number[] {
  return [...new Set(days)].sort((a, b) => a - b)
}

function sameDays(days: number[], expected: number[]): boolean {
  return days.join() === expected.join()
}
