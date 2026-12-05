// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineLimits, EngineLimitWindow } from '@shared/protocol'
import type { GetAccountRateLimitsResponse } from './server/protocol/v2/GetAccountRateLimitsResponse'
import type { RateLimitSnapshot } from './server/protocol/v2/RateLimitSnapshot'
import type { RateLimitWindow } from './server/protocol/v2/RateLimitWindow'

export type LimitSnapshots = Readonly<Record<string, RateLimitSnapshot>>

export const CODEX_LIMIT_ID = 'codex'

export type WindowSlot = 'primary' | 'secondary'

const SLOTS: readonly WindowSlot[] = ['primary', 'secondary']
const MINUTES_PER_HOUR = 60
const MINUTES_PER_DAY = 1440
const NAMED_WINDOWS: Readonly<Record<number, string>> = {
  300: '5-hour limit',
  1440: 'Daily limit',
  10080: 'Weekly limit'
}
const MS_PER_S = 1000
const FULL_PERCENT = 100

export function windowLabel(mins: number | null): string {
  if (mins === null || mins <= 0) return 'Limit'
  const named = NAMED_WINDOWS[mins]
  if (named !== undefined) return named
  if (mins % MINUTES_PER_DAY === 0) return `${mins / MINUTES_PER_DAY}-day limit`
  if (mins % MINUTES_PER_HOUR === 0) return `${mins / MINUTES_PER_HOUR}-hour limit`
  return `${mins}-minute limit`
}

export function limitKey(snapshot: RateLimitSnapshot): string {
  return snapshot.limitId ?? CODEX_LIMIT_ID
}

export function windowId(key: string, slot: WindowSlot, w: RateLimitWindow): string {
  return `codex:${key}:${w.windowDurationMins ?? slot}`
}

export function mergeSnapshot(known: RateLimitSnapshot | undefined, next: RateLimitSnapshot): RateLimitSnapshot {
  if (known === undefined) return next
  return {
    ...next,
    limitName: next.limitName ?? known.limitName,
    primary: next.primary ?? known.primary,
    secondary: next.secondary ?? known.secondary
  }
}

export function readSnapshots(reply: GetAccountRateLimitsResponse): Record<string, RateLimitSnapshot> {
  const byLimitId = reply.rateLimitsByLimitId ?? { [limitKey(reply.rateLimits)]: reply.rateLimits }
  const snapshots: Record<string, RateLimitSnapshot> = {}
  for (const [key, snapshot] of Object.entries(byLimitId)) if (snapshot) snapshots[key] = snapshot
  return snapshots
}

export function toEngineLimits(
  snapshots: LimitSnapshots,
  ordinaryUsageAllowed: boolean | null,
  nowMs: number
): EngineLimits | null {
  const limits = codexFirst(snapshots)
  const windows = liveWindowsOf(snapshots, nowMs).map((l) => l.window)
  if (windows.length === 0) return null
  const reached =
    ordinaryUsageAllowed === null ? limits.some(([, s]) => isReached(s, nowMs)) : !ordinaryUsageAllowed
  return { engine: 'codex', windows, ...(reached && { reached: true }), at: nowMs }
}

export function walledWindows(snapshots: LimitSnapshots, nowMs: number): EngineLimitWindow[] {
  const live = liveWindowsOf(snapshots, nowMs)
  const full = live.filter((l) => l.window.usedPercent >= FULL_PERCENT)
  const reached = live.filter((l) => l.snapshot.rateLimitReachedType !== null)
  const walled = full.length > 0 ? full : reached.length > 0 ? reached : live.filter((l) => l.key === CODEX_LIMIT_ID)
  return walled.map((l) => l.window)
}

interface LiveWindow { key: string; snapshot: RateLimitSnapshot; window: EngineLimitWindow }

function liveWindowsOf(snapshots: LimitSnapshots, nowMs: number): LiveWindow[] {
  return codexFirst(snapshots).flatMap(([key, snapshot]) =>
    liveSlots(snapshot, nowMs).map(([slot, w]) => ({ key, snapshot, window: engineWindow(key, snapshot, slot, w) }))
  )
}

function codexFirst(snapshots: LimitSnapshots): Array<[string, RateLimitSnapshot]> {
  const isCodex = (key: string): number => Number(key === CODEX_LIMIT_ID)
  return Object.entries(snapshots).sort(([a], [b]) => isCodex(b) - isCodex(a))
}

function liveSlots(s: RateLimitSnapshot, nowMs: number): Array<[WindowSlot, RateLimitWindow]> {
  return SLOTS.flatMap((slot): Array<[WindowSlot, RateLimitWindow]> => {
    const w = s[slot]
    return w !== null && (w.resetsAt === null || w.resetsAt * MS_PER_S > nowMs) ? [[slot, w]] : []
  })
}

function isReached(s: RateLimitSnapshot, nowMs: number): boolean {
  const live = liveSlots(s, nowMs).map(([, w]) => w)
  return live.length > 0 && (s.rateLimitReachedType !== null || live.some((w) => w.usedPercent >= FULL_PERCENT))
}

function engineWindow(key: string, s: RateLimitSnapshot, slot: WindowSlot, w: RateLimitWindow): EngineLimitWindow {
  const label = windowLabel(w.windowDurationMins)
  return {
    id: windowId(key, slot, w),
    label: key === CODEX_LIMIT_ID ? label : `${s.limitName ?? key} · ${label}`,
    usedPercent: w.usedPercent,
    ...(w.resetsAt !== null && { resetsAt: new Date(w.resetsAt * MS_PER_S).toISOString() }),
    ...(w.windowDurationMins !== null && { windowMins: w.windowDurationMins })
  }
}
