// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UsageCountMetric, UsageDims, UsagePeakMetric, UsageSampleMetric } from '@shared/protocol'

export interface UsageCounter {
  count<M extends UsageCountMetric>(metric: M, dims?: UsageDims<M>): void
  peak(metric: UsagePeakMetric, value: number): void
  sample(metric: UsageSampleMetric, ms: number): void
}
