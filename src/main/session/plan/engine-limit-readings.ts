// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineLimits, EngineLimitWindow, ExternalEngine } from '@shared/protocol'
import type { LimitReading, LimitReadingBatch, PlanWall } from './limit-reading'

const readingOf = (w: EngineLimitWindow, readAt?: number): LimitReading => ({
  windowId: w.id,
  label: w.label,
  usedPercent: w.usedPercent,
  resetsAt: w.resetsAt,
  pastLimit: 'unknown',
  readAt
})

export function engineBatch(limits: EngineLimits): LimitReadingBatch {
  return { engine: limits.engine, readings: limits.windows.map((w) => readingOf(w, limits.at)) }
}

export function engineWall(engine: ExternalEngine, windows: readonly EngineLimitWindow[]): PlanWall {
  const resets = windows.flatMap((w) => (w.resetsAt ? [Date.parse(w.resetsAt)] : []))
  return {
    engine,
    windowIds: windows.map((w) => w.id),
    ...(resets.length > 0 ? { resetsAt: Math.min(...resets) } : {}),
    unwarned: windows.filter((w) => w.usedPercent >= 100).map((w) => readingOf(w))
  }
}
