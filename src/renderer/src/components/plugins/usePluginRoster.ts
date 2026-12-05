// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { AgentEngine, PluginInstalled, PluginOffer, PluginRoster, PluginView } from '@shared/protocol'
import { useStore } from '../../store'
import { pluginKey, rosterOf, type PluginRead } from '../../store/slices/plugins'
import { trace } from '../lib/trace'

const api = window.api
const log = trace('plugins')

export const reasonOf = (e: unknown): string => String(e instanceof Error ? e.message : e).replace(/^Error invoking remote method '[^']*': (Error: )?/, '')

const reads = new Map<string, number>()
const supersede = (key: string): number => {
  const at = (reads.get(key) ?? 0) + 1
  reads.set(key, at)
  return at
}

export function readPlugins(engine: AgentEngine, projectId: string): void {
  const key = pluginKey(engine, projectId)
  const at = supersede(key)
  const note = useStore.getState().notePluginRead
  api.pluginRoster(engine, projectId).then(
    (r) => reads.get(key) === at && note(engine, projectId, r),
    (e: unknown) => reads.get(key) === at && note(engine, projectId, { failed: reasonOf(e) })
  )
}

export function usePluginRead(engine: AgentEngine | undefined, projectId: string | undefined, active = true): PluginRead | undefined {
  const read = useStore((s) => (engine && projectId ? s.pluginReads[pluginKey(engine, projectId)] : undefined))
  useEffect(() => {
    if (active && engine && projectId && !read) readPlugins(engine, projectId)
  }, [active, engine, projectId, read === undefined])
  return read
}

export interface PluginRosterState {
  roster: PluginRoster | null
  failed: string | null
  read(): void
  rowError: Record<string, string>
  setEnabled(p: PluginView, enabled: boolean): void
  uninstall(p: PluginView): void
  trust(p: PluginView): void
  install(offer: PluginOffer): Promise<PluginInstalled>
}

const withEnabled = (roster: PluginRoster, id: string, enabled: boolean): PluginRoster => ({
  ...roster,
  marketplaces: roster.marketplaces.map((m) => ({ ...m, plugins: m.plugins.map((p) => (p.id === id ? { ...p, enabled } : p)) }))
})

export function usePluginRoster(engine: AgentEngine, projectId: string): PluginRosterState {
  const key = pluginKey(engine, projectId)
  const stored = useStore((s) => s.pluginReads[key])
  const noteRead = useStore((s) => s.notePluginRead)
  const note = useStore((s) => s.notePluginChange)
  const [stale, setStale] = useState(stored)
  const [rowError, setRowError] = useState<Record<string, string>>({})

  const read = (): void => {
    setStale(useStore.getState().pluginReads[key])
    readPlugins(engine, projectId)
  }
  useEffect(read, [engine, projectId])

  const roster = rosterOf(stored) ?? null
  const failed = stored && stored !== stale && 'failed' in stored ? stored.failed : null
  const clearRow = (id: string): void => setRowError(({ [id]: _, ...rest }) => rest)
  const failRow = (id: string) => (e: unknown): void => setRowError((errs) => ({ ...errs, [id]: reasonOf(e) }))
  const flip = (id: string, enabled: boolean): void => {
    supersede(key)
    const now = rosterOf(useStore.getState().pluginReads[key])
    if (now) noteRead(engine, projectId, withEnabled(now, id, enabled))
  }

  return {
    roster,
    failed,
    read,
    rowError,
    setEnabled: (p, enabled) => {
      log('switch', { engine, id: p.id, enabled })
      clearRow(p.id)
      flip(p.id, enabled)
      note(engine, p.id, { was: p.enabled, now: enabled })
      api.setPluginEnabled(engine, projectId, p.id, enabled).catch((e: unknown) => {
        flip(p.id, p.enabled)
        note(engine, p.id, { was: p.enabled, now: p.enabled })
        failRow(p.id)(e)
      })
    },
    uninstall: (p) => {
      log('uninstall', { engine, id: p.id })
      clearRow(p.id)
      api.uninstallPlugin(engine, projectId, p.id).then(() => (note(engine, p.id, { fresh: true }), read()), failRow(p.id))
    },
    trust: (p) => {
      log('trust', { engine, id: p.id })
      clearRow(p.id)
      api.trustPluginHooks(engine, projectId, p.id).then(() => (note(engine, p.id, { fresh: true }), read()), failRow(p.id))
    },
    install: async (offer) => {
      log('install', { engine, id: offer.id })
      const done = await api.installPlugin(engine, projectId, offer.id)
      note(engine, offer.id, { fresh: true })
      read()
      return done
    }
  }
}
