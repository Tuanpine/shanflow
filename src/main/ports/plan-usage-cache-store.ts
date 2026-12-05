// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PlanUsage, PlanUsageSample } from '@shared/protocol'

export interface CachedPlanUsage {
  usage: PlanUsage
  at: number
}

export interface PlanUsageCacheStore {
  get(): CachedPlanUsage | undefined
  save(cached: CachedPlanUsage): void
  getHistory(): PlanUsageSample[]
  saveHistory(samples: PlanUsageSample[]): void
}
