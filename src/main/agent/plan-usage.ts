// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PlanUsage, PlanUsageBucket, PlanUsageModelBucket } from '@shared/protocol'
import type { PlanAccount } from '../ports/near-limit-ledger'

type FreshReader = (usage: PlanUsage, account: PlanAccount) => void

interface SdkUsageBucket {
  utilization: number | null
  resets_at: string | null
}

interface SdkServerLimit {
  kind: string
  percent: number | null
  resets_at: string | null
  scope?: { model?: { display_name?: string } | null } | null
}

export interface SdkUsageResponse {
  subscription_type?: string | null
  rate_limits_available: boolean
  rate_limits: {
    five_hour?: SdkUsageBucket | null
    seven_day?: SdkUsageBucket | null
    seven_day_opus?: SdkUsageBucket | null
    seven_day_sonnet?: SdkUsageBucket | null
    model_scoped?: (SdkUsageBucket & { display_name: string })[]
    limits?: SdkServerLimit[]
    extra_usage?: { is_enabled?: boolean | null } | null
  } | null
}

const PLANS: ReadonlySet<string> = new Set(['pro', 'max', 'team', 'enterprise'])

const ENDPOINT_SNAPSHOT_MAX_MS = 60_000
const EXTRA_USAGE_CARRY_MS = 3_600_000

function accountOf(res: SdkUsageResponse, now: number, apiAt: number | undefined): PlanAccount {
  const plan = res.subscription_type ?? ''
  const extraUsage = res.rate_limits?.extra_usage?.is_enabled
  const readAt = res.rate_limits?.limits ? now - ENDPOINT_SNAPSHOT_MAX_MS : apiAt
  return {
    ...(PLANS.has(plan) && { plan: plan as PlanAccount['plan'] }),
    ...(typeof extraUsage === 'boolean' && { extraUsage }),
    ...(readAt !== undefined && { readAt })
  }
}

interface ActivityFrame {
  type: string
  parent_tool_use_id?: string | null
  event?: { type?: string }
}

export class ApiActivity {
  private at: number | undefined
  private readonly opened = new Map<string, number>()

  public observe(m: ActivityFrame): void {
    if (m.type !== 'stream_event') return
    const stream = m.parent_tool_use_id ?? ''
    if (m.event?.type === 'message_start') this.opened.set(stream, Date.now())
    if (m.event?.type !== 'message_stop') return
    const started = this.opened.get(stream)
    this.opened.delete(stream)
    if (started !== undefined) this.at = Math.max(this.at ?? 0, started)
  }

  public lastAt(): number | undefined {
    return this.at
  }
}

function bucket(b: SdkUsageBucket | null | undefined): PlanUsageBucket | null {
  return b && typeof b.utilization === 'number'
    ? { utilization: b.utilization, resetsAt: String(b.resets_at ?? '') }
    : null
}

export function mapPlanUsage(res: SdkUsageResponse): PlanUsage | null {
  if (!res.rate_limits_available || !res.rate_limits) return null
  const rl = res.rate_limits
  const named = [
    ...(rl.model_scoped ?? []),
    ...(rl.limits ?? []).flatMap((l) => {
      const name = l.kind === 'weekly_scoped' ? l.scope?.model?.display_name : undefined
      return name ? [{ display_name: name, utilization: l.percent, resets_at: l.resets_at }] : []
    })
  ]
  const tracked = named.flatMap((m) => {
    const b = bucket(m)
    return b ? [{ label: m.display_name, ...b }] : []
  })
  const modelScoped = tracked.filter((m, i) => tracked.findIndex((n) => n.label === m.label) === i)
  return {
    fiveHour: bucket(rl.five_hour),
    sevenDay: bucket(rl.seven_day),
    sevenDayOpus: bucket(rl.seven_day_opus),
    sevenDaySonnet: bucket(rl.seven_day_sonnet),
    ...(modelScoped.length > 0 && { modelScoped })
  }
}

export class PlanUsageMemory {
  private known: PlanUsageModelBucket[] = []
  private answered = false
  private verifiedExtraUsage: { enabled: boolean; at: number } | undefined
  private readonly readers = new Set<FreshReader>()

  public recall(saved: PlanUsageModelBucket[]): void {
    if (!this.answered) this.known = saved
  }

  public onFreshReading(reader: FreshReader): () => void {
    this.readers.add(reader)
    return () => this.readers.delete(reader)
  }

  public read(res: SdkUsageResponse, now = Date.now(), apiAt?: number): PlanUsage | null {
    const usage = mapPlanUsage(res)
    if (!usage) return null
    const account = this.carryExtraUsage(accountOf(res, now, apiAt), now)
    for (const reader of this.readers) reader(usage, account)
    const rl = res.rate_limits!
    if (rl.limits || rl.model_scoped) {
      this.known = usage.modelScoped ?? []
      this.answered = true
    }
    const { modelScoped: _listed, ...buckets } = usage
    const carried = this.known.filter((m) => Date.parse(m.resetsAt) > now)
    return { ...buckets, ...(carried.length > 0 && { modelScoped: carried }) }
  }

  private carryExtraUsage(account: PlanAccount, now: number): PlanAccount {
    const verified = this.verifiedExtraUsage
    if (account.extraUsage !== undefined) {
      if (account.readAt !== undefined && account.readAt >= (verified?.at ?? 0))
        this.verifiedExtraUsage = { enabled: account.extraUsage, at: account.readAt }
      return account
    }
    return verified && now - verified.at < EXTRA_USAGE_CARRY_MS ? { ...account, extraUsage: verified.enabled } : account
  }
}
