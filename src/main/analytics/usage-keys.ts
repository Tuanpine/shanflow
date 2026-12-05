// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  USAGE_COUNTERS,
  USAGE_DIMENSIONS,
  USAGE_PEAKS,
  USAGE_SAMPLES,
  type UsageCountKey,
  type UsageCountMetric,
  type UsageDimension,
  type UsageDims,
  type UsagePeakMetric,
  type UsageSampleMetric
} from '@shared/protocol'

const isCountMetric = (metric: string): metric is UsageCountMetric => Object.hasOwn(USAGE_COUNTERS, metric)

const allows = (dim: UsageDimension, value: unknown): boolean =>
  (USAGE_DIMENSIONS[dim] as readonly unknown[]).includes(value)

export function countKeys<M extends UsageCountMetric>(metric: M, dims?: UsageDims<M>): UsageCountKey[] {
  if (!isCountMetric(metric)) return []
  const given = (dims ?? {}) as Partial<Record<UsageDimension, unknown>>
  const splits = (USAGE_COUNTERS[metric] as readonly UsageDimension[])
    .filter((dim) => allows(dim, given[dim]))
    .map((dim) => `${metric}:${dim}:${String(given[dim])}` as UsageCountKey)
  return [metric, ...splits]
}

export const isPeakMetric = (metric: string): metric is UsagePeakMetric => (USAGE_PEAKS as readonly string[]).includes(metric)

export const isSampleMetric = (metric: string): metric is UsageSampleMetric => (USAGE_SAMPLES as readonly string[]).includes(metric)
