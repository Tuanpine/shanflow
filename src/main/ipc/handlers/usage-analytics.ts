// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UsageEntry } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function usageAnalyticsHandlers(
  ctx: HandlerContext
): HandlersFor<'getAnalytics' | 'setAnalyticsConsent' | 'countUsage'> {
  const { analytics } = ctx
  return {
    getAnalytics: () => analytics.status(),
    setAnalyticsConsent: (on: boolean) => analytics.setConsent(on),
    countUsage: (entry: UsageEntry) => analytics.record(entry)
  }
}
