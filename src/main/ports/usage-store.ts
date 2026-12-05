// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DurationBucket, UsageCountKey, UsageErrorLine, UsageEvent, UsagePeakMetric, UsageSampleMetric } from '@shared/protocol'

export interface UsageTally {
  from?: number
  counts: Partial<Record<UsageCountKey, number>>
  peaks: Partial<Record<UsagePeakMetric, number>>
  samples: Partial<Record<UsageSampleMetric, Partial<Record<DurationBucket, number>>>>
  activeMinutes: number
  events: UsageEvent[]
  errors?: UsageErrorLine[]
}

export interface StoredUsage {
  consent?: boolean
  announced?: boolean
  running?: boolean
  tally: UsageTally
}

export interface UsageStore {
  load(): StoredUsage
  save(state: StoredUsage): void
}
