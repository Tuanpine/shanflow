// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, PluginRoster } from '@shared/protocol'
import type { EventHandlers, Slice } from './kit'
import type { SettingsTab } from '../surface-types'

export interface PluginsTarget {
  engine: AgentEngine
  sessionId?: string
  focus?: string
  back?: SettingsTab
}

export type PluginChange = { was: boolean; now: boolean } | { fresh: true }

export type PluginRead = PluginRoster | { failed: string }

export interface PluginsSlice {
  pluginsOpen: PluginsTarget | null
  pluginChanges: Record<string, PluginChange>
  pluginReads: Record<string, PluginRead>
  pluginsAtStart: Record<string, number>
  openPlugins(target: PluginsTarget): void
  closePlugins(): void
  notePluginChange(engine: AgentEngine, id: string, change: PluginChange): void
  notePluginRead(engine: AgentEngine, projectId: string, read: PluginRead): void
}

export const pluginKey = (engine: AgentEngine, id: string): string => `${engine}:${id}`

export const createPluginsSlice: Slice<PluginsSlice> = (set) => ({
  pluginsOpen: null,
  pluginChanges: {},
  pluginReads: {},
  pluginsAtStart: {},
  openPlugins: (target) => set({ settingsOpen: false, mcpOpen: false, mcpInitial: null, pluginsOpen: target }),
  closePlugins: () => set({ pluginsOpen: null }),
  notePluginChange: (engine, id, change) =>
    set((s) => {
      const key = pluginKey(engine, id)
      const held = s.pluginChanges[key]
      if (held && 'fresh' in held) return {}
      const next = held && 'was' in change ? { was: held.was, now: change.now } : change
      return { pluginChanges: { ...s.pluginChanges, [key]: next } }
    }),
  notePluginRead: (engine, projectId, read) => set((s) => ({ pluginReads: { ...s.pluginReads, [pluginKey(engine, projectId)]: read } }))
})

export const pluginsEvents: EventHandlers<'session.plugins'> = {
  'session.plugins': (set, _get, e) => set((s) => ({ pluginsAtStart: { ...s.pluginsAtStart, [e.sessionId]: e.on } }))
}

export const changedSinceOpen = (change: PluginChange | undefined): boolean => !!change && ('fresh' in change || change.was !== change.now)

export const engineChanged = (changes: Record<string, PluginChange>, engine: AgentEngine): boolean =>
  Object.entries(changes).some(([key, change]) => key.startsWith(`${engine}:`) && changedSinceOpen(change))

export const rosterOf = (read: PluginRead | undefined): PluginRoster | undefined => (read && 'marketplaces' in read ? read : undefined)

export const pluginsOn = (roster: PluginRoster): number => roster.marketplaces.reduce((n, m) => n + m.plugins.filter((p) => p.enabled).length, 0)
