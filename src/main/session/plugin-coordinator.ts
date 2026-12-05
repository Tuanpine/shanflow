// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, PluginCatalog, PluginInstalled, PluginRoster } from '@shared/protocol'
import type { EnginePlugins, Ports } from '../ports'
import { projectPath } from './session-lookup'

type PluginPorts = Pick<Ports, 'projectStore' | 'enginePlugins' | 'usage'>

export class PluginCoordinator {
  public constructor(private readonly ports: PluginPorts) {}

  public roster(engine: AgentEngine, projectId: string): Promise<PluginRoster> {
    return this.at(engine, projectId, (port, cwd) => port.roster(cwd))
  }

  public catalog(engine: AgentEngine, projectId: string): Promise<PluginCatalog> {
    return this.at(engine, projectId, (port, cwd) => port.catalog(cwd))
  }

  public setEnabled(engine: AgentEngine, projectId: string, id: string, enabled: boolean): Promise<void> {
    return this.at(engine, projectId, (port, cwd) => port.setEnabled(cwd, id, enabled))
  }

  public async install(engine: AgentEngine, projectId: string, id: string): Promise<PluginInstalled> {
    const installed = await this.at(engine, projectId, (port, cwd) => port.install(cwd, id))
    this.ports.usage?.count('extension.added', { extension: 'plugin' })
    return installed
  }

  public uninstall(engine: AgentEngine, projectId: string, id: string): Promise<void> {
    return this.at(engine, projectId, (port, cwd) => port.uninstall(cwd, id))
  }

  public trustHooks(engine: AgentEngine, projectId: string, id: string): Promise<void> {
    return this.at(engine, projectId, (port, cwd) => port.trustHooks(cwd, id))
  }

  private async at<T>(engine: AgentEngine, projectId: string, run: (port: EnginePlugins, cwd: string) => Promise<T>): Promise<T> {
    const port = this.ports.enginePlugins?.[engine]
    if (!port) throw new Error(`No plugins for ${engine}`)
    return run(port, projectPath(this.ports, projectId))
  }
}
