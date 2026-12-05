// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UsageCountMetric, UsageDims, UsageEntry, UsagePeakMetric, UsageSampleMetric } from '@shared/protocol'

function send(entry: UsageEntry): void {
  try {
    void window.api.countUsage(entry).catch(() => undefined)
  } catch {
  }
}

export const usage = {
  count: <M extends UsageCountMetric>(metric: M, dims?: UsageDims<M>): void => send({ kind: 'count', metric, dims } as UsageEntry),
  peak: (metric: UsagePeakMetric, value: number): void => send({ kind: 'peak', metric, value }),
  sample: (metric: UsageSampleMetric, ms: number): void => send({ kind: 'sample', metric, ms })
}
