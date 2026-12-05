// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineLimits, ExternalEngine, PlanUsageSample } from '@shared/protocol'
import { CODEX_LIMIT_ID } from './rate-limit-windows'

export interface LimitHistoryStore {
  get(engine: ExternalEngine): PlanUsageSample[]
  save(engine: ExternalEngine, samples: PlanUsageSample[]): void
}

const WEEK_MINS = 10_080
const PLAN_WEEK_ID = `codex:${CODEX_LIMIT_ID}:${WEEK_MINS}`
const MIN_SPACING_MS = 20 * 60_000
const RETENTION_MS = 8 * 86_400_000

export class CodexLimitHistory {
  public constructor(
    private readonly store: LimitHistoryStore,
    private readonly now: () => number = Date.now
  ) {}

  public samples(): PlanUsageSample[] {
    return this.store.get('codex')
  }

  public record(limits: EngineLimits): void {
    const week = limits.windows.find((w) => w.id === PLAN_WEEK_ID)
    if (week?.resetsAt === undefined) return
    const now = this.now()
    const known = this.samples()
    const kept = known.filter((s) => s.at > now - RETENTION_MS)
    const last = kept.at(-1)
    const isNews =
      !last || last.utilization !== week.usedPercent || last.resetsAt !== week.resetsAt || now - last.at >= MIN_SPACING_MS
    if (isNews) kept.push({ at: now, utilization: week.usedPercent, resetsAt: week.resetsAt })
    if (kept.length !== known.length || isNews) this.store.save('codex', kept)
  }

  public clear(): void {
    if (this.samples().length > 0) this.store.save('codex', [])
  }
}
