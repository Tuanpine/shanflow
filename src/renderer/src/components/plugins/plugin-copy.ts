// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PluginPart, PluginPartKind, PluginView } from '@shared/protocol'

const NOUN: Record<PluginPartKind, [string, string]> = {
  skills: ['skill', 'skills'],
  mcpServers: ['MCP server', 'MCP servers'],
  hooks: ['hook', 'hooks'],
  apps: ['app', 'apps'],
  agents: ['agent', 'agents'],
  scheduledTasks: ['scheduled task', 'scheduled tasks'],
  appTemplates: ['app template', 'app templates'],
  lspServers: ['language server', 'language servers'],
  outputStyles: ['output style', 'output styles']
}

const ORDER: PluginPartKind[] = ['skills', 'mcpServers', 'hooks', 'apps', 'agents', 'scheduledTasks', 'appTemplates', 'lspServers', 'outputStyles']

export const ALSO: ReadonlySet<PluginPartKind> = new Set(['scheduledTasks', 'appTemplates', 'lspServers', 'outputStyles'])

export const DETAIL_LABEL: Record<Exclude<PluginPartKind, 'scheduledTasks' | 'appTemplates' | 'lspServers' | 'outputStyles'>, string> = {
  skills: 'Skills',
  mcpServers: 'MCP servers',
  hooks: 'Hooks',
  apps: 'Apps',
  agents: 'Agents'
}

export const REACH = 'A change reaches new sessions. Sessions already open keep their plugins until you reopen them.'
export const CHANGED_TIP = 'Applies to new sessions'

export const plural = (n: number, kind: PluginPartKind): string => `${n} ${NOUN[kind][n === 1 ? 0 : 1]}`

export function countsOf(parts: PluginPart[]): Array<{ kind: PluginPartKind; n: number }> {
  return ORDER.map((kind) => ({ kind, n: parts.filter((p) => p.kind === kind).length })).filter((c) => c.n > 0)
}

const held = (p: Pick<PluginView, 'hooks'>): boolean => p.hooks === 'untrusted' || p.hooks === 'changed'

export function bringsLine(p: Pick<PluginView, 'parts' | 'hooks'>): string {
  return countsOf(p.parts)
    .map(({ kind, n }) => plural(n, kind) + (kind === 'hooks' && held(p) ? ', not running' : ''))
    .join(' · ')
}

export function bringsSentence(parts: PluginPart[]): string {
  const said = countsOf(parts).map(({ kind, n }) => plural(n, kind))
  return said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said.at(-1)}` : (said[0] ?? '')
}

export const heldHooksNote = (changedSinceTrusted: boolean): string =>
  changedSinceTrusted ? 'Its hooks changed, so they don’t run until you trust them again.' : 'Its hooks don’t run until you trust them.'

export function matches(p: PluginView, needle: string): boolean {
  if (!needle) return true
  return [p.name, p.title ?? '', p.marketplace, ...p.parts.map((x) => x.name)].some((s) => s.toLowerCase().includes(needle))
}
