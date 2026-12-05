// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PluginCatalog, PluginInstalled, PluginMarketplace, PluginOffer, PluginRoster, PluginView } from '@shared/protocol'
import type { EnginePlugins } from '../../ports'
import { runClaudePluginCli } from '../plugin-cli'
import { claudePluginFacts } from './claude-plugin-parts'

export type ClaudePluginCli = (cwd: string, args: string[]) => Promise<string>

interface ClaudeInstalled {
  id: string
  version?: string
  scope?: string
  enabled: boolean
  installPath?: string
  mcpServers?: Record<string, unknown>
}

interface ClaudeAvailable {
  pluginId: string
  name: string
  description?: string
  marketplaceName: string
}

const nameOf = (id: string): { name: string; marketplace: string } => {
  const at = id.lastIndexOf('@')
  return at > 0 ? { name: id.slice(0, at), marketplace: id.slice(at + 1) } : { name: id, marketplace: '' }
}

function grouped<P extends { marketplace: string }>(plugins: P[]): Array<PluginMarketplace<P>> {
  const byName = new Map<string, P[]>()
  for (const p of plugins) byName.set(p.marketplace, [...(byName.get(p.marketplace) ?? []), p])
  return [...byName].map(([name, list]) => ({ name, plugins: list }))
}

const tidy = (message: string): string =>
  message.replace(/Plugin temp_local_\w+ has a corrupt manifest file at \S+?\.(?=\s|$)/, 'Its plugin.json is corrupt.')

export class ClaudePlugins implements EnginePlugins {
  public constructor(private readonly cli: ClaudePluginCli = runClaudePluginCli) {}

  public async roster(cwd: string): Promise<PluginRoster> {
    const installed = await this.installed(cwd)
    const views = await Promise.all(installed.map((p) => this.view(p)))
    return { engine: 'claude', marketplaces: grouped(views), capabilities: { hookTrust: false } }
  }

  public async catalog(cwd: string): Promise<PluginCatalog> {
    const listed = JSON.parse(await this.cli(cwd, ['list', '--available', '--json'])) as { installed?: ClaudeInstalled[]; available?: ClaudeAvailable[] }
    const offers: PluginOffer[] = [
      ...(listed.available ?? []).map((p) => ({ id: p.pluginId, name: p.name, marketplace: p.marketplaceName, ...(p.description ? { description: p.description } : {}), installed: false })),
      ...(listed.installed ?? []).map((p) => ({ id: p.id, ...nameOf(p.id), installed: true }))
    ]
    return { engine: 'claude', marketplaces: grouped(offers) }
  }

  public async setEnabled(cwd: string, id: string, enabled: boolean): Promise<void> {
    await this.cli(cwd, [enabled ? 'enable' : 'disable', id, '--json'])
  }

  public async install(cwd: string, id: string): Promise<PluginInstalled> {
    try {
      await this.cli(cwd, ['install', id, '--json', '-y'])
    } catch (e) {
      throw new Error(tidy(e instanceof Error ? e.message : String(e)))
    }
    return { signIns: [] }
  }

  public async uninstall(cwd: string, id: string): Promise<void> {
    const scope = (await this.installed(cwd)).find((p) => p.id === id)?.scope ?? 'user'
    await this.cli(cwd, ['uninstall', id, '-s', scope, '--json'])
  }

  public trustHooks(): Promise<void> {
    return Promise.reject(new Error('Claude Code has no hook trust step'))
  }

  private async installed(cwd: string): Promise<ClaudeInstalled[]> {
    return JSON.parse(await this.cli(cwd, ['list', '--json'])) as ClaudeInstalled[]
  }

  private async view(p: ClaudeInstalled): Promise<PluginView> {
    const facts = p.installPath ? await claudePluginFacts(p.installPath, Object.keys(p.mcpServers ?? {})) : { parts: [] }
    return { id: p.id, ...nameOf(p.id), ...(p.version ? { version: p.version } : {}), enabled: p.enabled, ...facts }
  }
}
