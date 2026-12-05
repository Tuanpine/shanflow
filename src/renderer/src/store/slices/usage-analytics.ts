// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AnalyticsStatus } from '@shared/protocol'
import type { Slice } from './kit'
import { trace } from '../../components/lib/trace'

const api = window.api
const log = trace('store')

export interface UsageAnalyticsSlice {
  analytics: AnalyticsStatus | null
  loadAnalytics(): Promise<void>
  setAnalyticsConsent(on: boolean): Promise<void>
}

export const createUsageAnalyticsSlice: Slice<UsageAnalyticsSlice> = (set) => {
  const take = async (what: string, call: () => Promise<AnalyticsStatus>): Promise<void> => {
    try {
      const analytics = await call()
      log('analytics', { what, consent: analytics.consent })
      set({ analytics })
    } catch (err) {
      log.warn('analytics-failed', { what, err: String(err) })
    }
  }
  return {
    analytics: null,
    loadAnalytics: () => take('load', () => api.getAnalytics()),
    setAnalyticsConsent: (on) => take(on ? 'on' : 'off', () => api.setAnalyticsConsent(on))
  }
}
