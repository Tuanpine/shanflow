// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PluginMarketplace, PluginOffer, PluginPart, PluginView } from '@shared/protocol'
import type { HookMetadata } from '../server/protocol/v2/HookMetadata'
import type { MarketplaceLoadErrorInfo } from '../server/protocol/v2/MarketplaceLoadErrorInfo'
import type { PluginDetail } from '../server/protocol/v2/PluginDetail'
import type { PluginMarketplaceEntry } from '../server/protocol/v2/PluginMarketplaceEntry'
import type { PluginSummary } from '../server/protocol/v2/PluginSummary'
import type { CodexAppsState } from '../mcp/apps'

export interface PluginSource {
  marketplacePath: string | null
  remoteMarketplaceName: string | null
  pluginName: string
}

export const sourceOf = (m: PluginMarketplaceEntry, p: PluginSummary): PluginSource =>
  m.path ? { marketplacePath: m.path, remoteMarketplaceName: null, pluginName: p.name } : { marketplacePath: null, remoteMarketplaceName: m.name, pluginName: p.name }

const optional = <K extends string>(key: K, value: string | null | undefined): Partial<Record<K, string>> =>
  value ? ({ [key]: value } as Record<K, string>) : {}

const eventName = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1)

type HookTrust = NonNullable<PluginView['hooks']>
const RANK: Record<HookTrust, number> = { trusted: 0, changed: 1, untrusted: 2 }
const trustOf = (status: HookMetadata['trustStatus']): HookTrust => (status === 'untrusted' ? 'untrusted' : status === 'modified' ? 'changed' : 'trusted')

export function hookTrustByPlugin(hooks: HookMetadata[]): Map<string, HookTrust> {
  const trust = new Map<string, HookTrust>()
  for (const hook of hooks) {
    if (hook.source !== 'plugin' || !hook.pluginId) continue
    const state = trustOf(hook.trustStatus)
    const held = trust.get(hook.pluginId)
    if (!held || RANK[state] > RANK[held]) trust.set(hook.pluginId, state)
  }
  return trust
}

function appPart(app: PluginDetail['apps'][number], apps: CodexAppsState | undefined): PluginPart {
  const connected = apps?.state === 'ready' && apps.apps.some((a) => a.id === app.id)
  const needsSignIn = apps?.state === 'ready' && !connected
  return { kind: 'apps', name: app.name, ...(needsSignIn ? optional('signInUrl', app.installUrl) : {}) }
}

export function partsOf(detail: PluginDetail, matchers: ReadonlyMap<string, string>, apps: CodexAppsState | undefined): PluginPart[] {
  const prefix = `${detail.summary.name}:`
  const named = (kind: PluginPart['kind'], names: string[]): PluginPart[] => names.map((name) => ({ kind, name }))
  return [
    ...named('skills', detail.skills.map((s) => (s.name.startsWith(prefix) ? s.name.slice(prefix.length) : s.name))),
    ...named('mcpServers', detail.mcpServers),
    ...detail.hooks.map((h): PluginPart => ({ kind: 'hooks', name: eventName(h.eventName), ...optional('detail', matchers.get(h.key)) })),
    ...detail.apps.map((app) => appPart(app, apps)),
    ...named('scheduledTasks', (detail.scheduledTasks ?? []).map((t) => t.name)),
    ...named('appTemplates', detail.appTemplates.map((t) => t.name))
  ]
}

function base(m: PluginMarketplaceEntry, p: PluginSummary): Pick<PluginView, 'id' | 'name' | 'marketplace' | 'title' | 'description'> {
  return {
    id: p.id,
    name: p.name,
    marketplace: m.name,
    ...optional('title', p.interface?.displayName),
    ...optional('description', p.interface?.shortDescription)
  }
}

export function pluginView(m: PluginMarketplaceEntry, p: PluginSummary, read: { parts: PluginPart[]; description?: string } | { failure: string }): PluginView {
  const version = p.localVersion ?? p.version
  const facts = 'failure' in read ? { parts: [], failure: read.failure } : { parts: read.parts, ...optional('description', read.description) }
  return { ...base(m, p), ...optional('version', version), enabled: p.enabled, ...facts }
}

export const offerOf = (m: PluginMarketplaceEntry, p: PluginSummary): PluginOffer => ({ ...base(m, p), installed: p.installed })

export const offered = (p: PluginSummary): boolean => p.installPolicy !== 'NOT_AVAILABLE' && p.availability === 'AVAILABLE'

const MANIFEST = /[\\/](?:\.agents[\\/]plugins|\.claude-plugin)[\\/]marketplace\.json$/

export function failedMarketplace<P>(error: MarketplaceLoadErrorInfo): PluginMarketplace<P> {
  const root = error.marketplacePath.replace(MANIFEST, '')
  return { name: root.split(/[\\/]/).pop() || root, failure: error.message, plugins: [] }
}

export const marketplaceOf = <P>(m: PluginMarketplaceEntry, plugins: P[]): PluginMarketplace<P> => ({
  name: m.name,
  ...optional('title', m.interface?.displayName),
  plugins
})
