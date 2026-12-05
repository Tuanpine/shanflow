// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UsageDayBucket, UsageFilters, UsageHourBucket, UsageTimeBucket } from '@shared/protocol'

const DAY_MS = 86_400_000
const MAX_BARS = 60

export type TrendUnit = 'tokens' | 'cost'

export interface TrendParts {
  warm: number
  cold: number
  output: number
}

export interface TrendCell {
  key: string
  label: string
  bucket: UsageTimeBucket | undefined
}

function parseDay(day: string): Date {
  const [yy, mm, dd] = day.split('-').map(Number)
  return new Date(yy ?? 1970, (mm ?? 1) - 1, dd ?? 1)
}

function localDayKey(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function fmtDay(day: string): string {
  return parseDay(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function fmtHour(hour: number): string {
  const d = new Date()
  d.setHours(hour, 0, 0, 0)
  return d.toLocaleTimeString(undefined, { hour: 'numeric' })
}

export function dayDomain(byDay: readonly { day: string }[], window: UsageFilters['window']): string[] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  let count = window === '1d' ? 1 : window === '7d' ? 7 : 30
  if (window === 'all' || window === undefined) {
    const first = byDay[0]
    const span = first ? Math.floor((today.getTime() - parseDay(first.day).getTime()) / DAY_MS) + 1 : 7
    count = Math.min(MAX_BARS, Math.max(7, span))
  }
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() - (count - 1 - i))
    return localDayKey(d)
  })
}

export function hourDomain(): number[] {
  return Array.from({ length: new Date().getHours() + 1 }, (_, h) => h)
}

export function dayCells(byDay: UsageDayBucket[], window: UsageFilters['window']): TrendCell[] {
  const byKey = new Map(byDay.map((b) => [b.day, b]))
  return dayDomain(byDay, window).map((day) => ({ key: day, label: fmtDay(day), bucket: byKey.get(day) }))
}

export function hourCells(byHour: UsageHourBucket[]): TrendCell[] {
  const byKey = new Map(byHour.map((b) => [b.hour, b]))
  return hourDomain().map((hour) => ({ key: `h${hour}`, label: fmtHour(hour), bucket: byKey.get(hour) }))
}

export function cellValue(b: UsageTimeBucket, unit: TrendUnit): number {
  return unit === 'cost' ? b.cost.usd : b.tokens
}

export function cellParts(b: UsageTimeBucket, unit: TrendUnit): TrendParts {
  if (unit === 'cost') return { warm: b.cost.warmUsd, cold: b.cost.coldUsd, output: b.cost.outputUsd }
  return {
    warm: b.cacheReadInputTokens,
    cold: Math.max(0, b.inputTokens - b.cacheReadInputTokens),
    output: Math.max(0, b.tokens - b.inputTokens)
  }
}
