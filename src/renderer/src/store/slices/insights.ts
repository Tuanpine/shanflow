// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { usageFilterKey, type UsageFilters, type UsageStats } from '@shared/protocol'
import type { Slice } from './kit'

const api = window.api

let statsSeq = 0
let shownKey = ''

export interface InsightsSlice {
  usageStats: UsageStats | null
  usageStatsLoading: boolean
  usageFilters: UsageFilters
  usageProjectId: string | null

  openDashboard(): void
  openUsage(projectId: string): void
  loadUsageStats(patch?: Partial<UsageFilters>): Promise<void>
}

export const createInsightsSlice: Slice<InsightsSlice> = (set, get) => ({
  usageStats: null,
  usageStatsLoading: false,
  usageFilters: { window: '30d', model: null, includeArchived: true, engine: 'all' },
  usageProjectId: null,

  openDashboard() {
    set({ view: 'dashboard', usageProjectId: null, activeId: null, agentStack: [], magnify: null, focusedPeerId: null, changesScope: null })
    void get().loadUsageStats()
  },

  openUsage(projectId) {
    set({ view: 'usage', usageProjectId: projectId, activeId: null, agentStack: [], magnify: null, focusedPeerId: null, changesScope: null })
    if (!get().usageStats) void get().loadUsageStats()
  },

  async loadUsageStats(patch) {
    const filters = patch ? { ...get().usageFilters, ...patch } : get().usageFilters
    const seq = ++statsSeq
    const key = usageFilterKey(filters)
    set({ usageFilters: filters, usageStatsLoading: true })
    if (!get().usageStats || key !== shownKey)
      void api.getCachedUsageStats(filters).then((cached) => {
        if (!cached || seq !== statsSeq || !get().usageStatsLoading) return
        shownKey = key
        set({ usageStats: cached })
      })
    try {
      const stats = await api.getUsageStats(filters)
      if (seq !== statsSeq) return
      shownKey = key
      set({ usageStats: stats, usageStatsLoading: false })
    } catch {
      if (seq !== statsSeq) return
      set({ usageStatsLoading: false })
    }
  }
})
