// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { NearLimitWarning, PlanUsage, PlanUsageBucket } from '@shared/protocol'
import type { PlanAccount } from '../../ports/near-limit-ledger'
import { logger } from '../../platform/logger'
import { resetIso } from './near-limit-walls'
import type { LimitReading, LimitReadingBatch, PlanWall } from './limit-reading'

const nlog = logger('near-limit')

const WALL_WINDOWS: ReadonlySet<string> = new Set(['five_hour', 'seven_day', 'seven_day_opus', 'seven_day_sonnet'])

interface PlanWindow {
  windowId: string
  modelLabel?: string
  bucket: PlanUsageBucket
}

function windowsOf(usage: PlanUsage): PlanWindow[] {
  const accountWide: Array<[string, PlanUsageBucket | null]> = [['five_hour', usage.fiveHour], ['seven_day', usage.sevenDay]]
  const perModel = [
    ...(usage.sevenDayOpus ? [{ label: 'Opus', ...usage.sevenDayOpus }] : []),
    ...(usage.sevenDaySonnet ? [{ label: 'Sonnet', ...usage.sevenDaySonnet }] : []),
    ...(usage.modelScoped ?? [])
  ]
  const byModel = new Map<string, PlanWindow>()
  for (const { label, ...bucket } of perModel) {
    const windowId = `seven_day_${label.toLowerCase()}`
    byModel.set(windowId, { windowId, modelLabel: label, bucket })
  }
  const windows = accountWide.flatMap(([windowId, bucket]) => (bucket ? [{ windowId, bucket }] : []))
  return [...windows, ...byModel.values()]
}

function readingOf(w: PlanWindow, account: PlanAccount): LimitReading {
  const verified = w.modelLabel === undefined ? account.extraUsage : undefined
  return {
    windowId: w.windowId,
    ...(w.modelLabel !== undefined ? { modelLabel: w.modelLabel } : {}),
    usedPercent: w.bucket.utilization,
    resetsAt: w.bucket.resetsAt,
    pastLimit: verified === undefined ? 'unknown' : verified ? 'billing' : 'stops',
    ...(account.readAt !== undefined ? { readAt: account.readAt } : {})
  }
}

export function claudeBatch(usage: PlanUsage, account: PlanAccount): LimitReadingBatch {
  return { engine: 'claude', plan: account.plan, readings: windowsOf(usage).map((w) => readingOf(w, account)) }
}

export function claudeWall(
  limitType: string | undefined,
  resetsAt: number | undefined,
  latest: readonly LimitReading[],
  standing: readonly NearLimitWarning[]
): PlanWall {
  if (limitType === undefined) return { engine: 'claude', windowIds: 'unresolved', resetsAt }
  if (limitType === 'overage') {
    const read = latest.length > 0 ? latest : standing.filter((w) => w.engine === 'claude').map(readingOfWarning)
    return { engine: 'claude', windowIds: read.filter(billsPastIt).map((r) => r.windowId) }
  }
  const at = resetIso(resetsAt)
  if (WALL_WINDOWS.has(limitType))
    return { engine: 'claude', windowIds: [limitType], resetsAt, unwarned: at ? [{ windowId: limitType, usedPercent: 100, resetsAt: at, pastLimit: 'unknown' }] : [] }
  nlog.info(`wall type=${limitType} resets=${at || '?'} → not mapped`)
  return { engine: 'claude', windowIds: 'unresolved', resetsAt }
}

const billsPastIt = (r: LimitReading): boolean => r.modelLabel === undefined && r.pastLimit === 'billing'

const readingOfWarning = (w: NearLimitWarning): LimitReading => ({
  windowId: w.windowId,
  modelLabel: w.modelLabel,
  usedPercent: w.used,
  resetsAt: w.resetsAt,
  pastLimit: w.pastLimit
})
