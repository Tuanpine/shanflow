// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AgentEngine,
  EngineLimits,
  EngineLimitWindow,
  PlanUsage,
  PlanUsageBucket,
  PlanUsageSample
} from '@shared/protocol'
import { windowPoints } from './WeekCurve'

export interface PlanLimit {
  name: string
  used: number
  resetsAt?: string | undefined
  windowMins?: number | undefined
}

export interface EnginePlan {
  engine: AgentEngine
  weekly: PlanLimit | null
  subs: PlanLimit[]
}

export type PlanSeverity = '' | 'warn' | 'crit'

const WARN_PCT = 80
const REACHED_PCT = 100
const WEEK_MINS = 10080
const DAY_MINS = 1440
const FIVE_HOUR_MINS = 300
const SEVERITY_RANK: Record<PlanSeverity, number> = { crit: 2, warn: 1, '': 0 }
const CODEX_NAMES: Readonly<Record<string, string>> = { '5-hour limit': '5-hour window', 'Weekly limit': 'Weekly' }

export function severity(used: number): PlanSeverity {
  return used >= REACHED_PCT ? 'crit' : used >= WARN_PCT ? 'warn' : ''
}

export function fmtResetAt(resetsAt: string): string {
  const d = new Date(resetsAt)
  const day = d.toLocaleDateString(undefined, { weekday: 'short' })
  const time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${day} ${time}`
}

export function fmtLimitReset(resetsAt: string, windowMins: number | undefined): string {
  if (windowMins === undefined || windowMins >= DAY_MINS) return fmtResetAt(resetsAt)
  return new Date(resetsAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

const fromBucket = (name: string, b: PlanUsageBucket | null, windowMins?: number): PlanLimit | null =>
  b && { name, used: b.utilization, resetsAt: b.resetsAt, ...(windowMins !== undefined && { windowMins }) }

export function claudePlan(plan: PlanUsage): EnginePlan {
  const subs = [
    fromBucket('Weekly · Opus', plan.sevenDayOpus),
    fromBucket('Weekly · Sonnet', plan.sevenDaySonnet),
    fromBucket('5-hour window', plan.fiveHour, FIVE_HOUR_MINS)
  ]
  return {
    engine: 'claude',
    weekly: fromBucket('Weekly', plan.sevenDay),
    subs: subs.filter((s): s is PlanLimit => s !== null)
  }
}

const fromWindow = (w: EngineLimitWindow): PlanLimit => ({
  name: CODEX_NAMES[w.label] ?? w.label,
  used: w.usedPercent,
  resetsAt: w.resetsAt,
  windowMins: w.windowMins
})

export function codexPlan(limits: EngineLimits | null | undefined, nowMs: number): EnginePlan | null {
  const live = (limits?.windows ?? []).filter((w) => w.resetsAt === undefined || Date.parse(w.resetsAt) > nowMs)
  if (live.length === 0) return null
  const weekly = live.find((w) => w.windowMins === WEEK_MINS)
  return {
    engine: 'codex',
    weekly: weekly ? fromWindow(weekly) : null,
    subs: live.filter((w) => w !== weekly).map(fromWindow)
  }
}

export function tightestLimit(plan: EnginePlan): PlanLimit | undefined {
  const all = plan.weekly ? [plan.weekly, ...plan.subs] : plan.subs
  return all.reduce<PlanLimit | undefined>((top, l) => (!top || l.used > top.used ? l : top), undefined)
}

export function byPressure(plans: readonly EnginePlan[]): { plan: EnginePlan; limit: PlanLimit }[] {
  return plans
    .flatMap((plan) => {
      const limit = tightestLimit(plan)
      return limit ? [{ plan, limit }] : []
    })
    .sort(
      (a, b) =>
        SEVERITY_RANK[severity(b.limit.used)] - SEVERITY_RANK[severity(a.limit.used)] || b.limit.used - a.limit.used
    )
}

export function weeklyBucket(weekly: PlanLimit | null): PlanUsageBucket | null {
  return weekly?.resetsAt === undefined ? null : { utilization: weekly.used, resetsAt: weekly.resetsAt }
}

export function hasCurve(weekly: PlanUsageBucket | null, history: PlanUsageSample[], nowMs: number): boolean {
  return !!weekly && windowPoints(weekly, history, nowMs).length >= 2
}
