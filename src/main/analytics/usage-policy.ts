// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DurationBucket, UptimeBucket } from '@shared/protocol'

const MINUTE_MS = 60 * 1000

export const ANALYTICS_POLICY = {
  batchMs: 15 * MINUTE_MS,
  retainMs: 7 * 24 * 60 * MINUTE_MS,
  requestTimeoutMs: 10_000,
  quitSendMs: 3000,
  turnSendGapMs: MINUTE_MS,
  saveDelayMs: 30_000,
  minuteMs: MINUTE_MS,
  idleLimitSec: 60,
  stallMs: 15_000,
  errorsMax: 30,
  errorTextMax: 1000,
  errorBytesMax: 48_000,
  scopeMax: 40,
  trailMax: 200,
  contextMax: 20,
  contextLineMax: 200
} as const

const DURATION_LADDER: readonly (readonly [number, DurationBucket])[] = [
  [1000, '<1s'],
  [2000, '1-2s'],
  [5000, '2-5s'],
  [10_000, '5-10s'],
  [30_000, '10-30s'],
  [Infinity, '30s+']
]

export const durationBucket = (ms: number): DurationBucket =>
  (DURATION_LADDER.find(([below]) => ms < below) ?? DURATION_LADDER[DURATION_LADDER.length - 1]!)[1]

const UPTIME_LADDER: readonly (readonly [number, UptimeBucket])[] = [
  [5 * MINUTE_MS, '<5m'],
  [30 * MINUTE_MS, '5-30m'],
  [120 * MINUTE_MS, '30m-2h'],
  [480 * MINUTE_MS, '2-8h'],
  [Infinity, '8h+']
]

export const uptimeBucket = (ms: number): UptimeBucket =>
  (UPTIME_LADDER.find(([below]) => ms < below) ?? UPTIME_LADDER[UPTIME_LADDER.length - 1]!)[1]

export function medianBucket(histogram: Partial<Record<DurationBucket, number>>): DurationBucket | undefined {
  const total = DURATION_LADDER.reduce((sum, [, b]) => sum + (histogram[b] ?? 0), 0)
  let seen = 0
  for (const [, bucket] of DURATION_LADDER) {
    seen += histogram[bucket] ?? 0
    if (total > 0 && seen * 2 >= total) return bucket
  }
  return undefined
}

const CRASH_REASONS = new Set(['crashed', 'oom', 'abnormal-exit', 'launch-failed', 'integrity-failure'])

export const isCrashReason = (reason: string): boolean => CRASH_REASONS.has(reason)
