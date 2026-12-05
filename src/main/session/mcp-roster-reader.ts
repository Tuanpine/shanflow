// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpRoster, McpServerStatus } from '@shared/protocol'
import type { McpApproval, McpRosterHandle, Ports } from '../ports'
import { claudeRoster, type OwnServerDecl, type ProjectServerDecl } from '../mcp/claude-roster'
import { spawnRejectedMcpjson } from '../mcp/mcpjson-spawn-gate'

export interface McpRosterSources {
  projectPath(projectId: string): string
  approval(projectPath: string): Promise<McpApproval>
  sessionStatus(sessionId: string): Promise<McpServerStatus[] | null>
  sessionDisabled(sessionId: string): string[]
  connectorsOff(): boolean
}

type RosterPorts = Pick<Ports, 'projectConfig' | 'agent'>

export class McpRosterReader {
  private readonly handleReads = new Map<string, Promise<McpServerStatus[] | null>>()

  public constructor(
    private readonly ports: RosterPorts,
    private readonly sources: McpRosterSources
  ) {}

  public async roster(projectId: string, sessionId?: string): Promise<McpRoster> {
    const path = this.sources.projectPath(projectId)
    const configured = this.ports.projectConfig.listMcpServerConfigs(path)
    const projectServers: ProjectServerDecl[] = configured
      .filter((s) => s.scope === 'project')
      .map(({ name, config, projectDisabled, declaredIn }) => ({ name, config, projectDisabled, ...(declaredIn ? { declaredIn } : {}) }))
    const ownServers: OwnServerDecl[] = configured.flatMap(({ name, scope, config, projectDisabled }) =>
      scope === 'project' ? [] : [{ name, scope, config, projectDisabled }]
    )
    const approval = await this.sources.approval(path)
    const session = sessionId ? await this.sources.sessionStatus(sessionId) : null
    const live =
      session ?? (await this.readByHandle(path, spawnRejectedMcpjson(projectServers.map((s) => s.name), approval)))
    const connectors = this.sources.connectorsOff() ? 'off' : this.ports.agent.authWithoutConnectors?.()
    return claudeRoster({
      live,
      ...(connectors ? { connectors } : {}),
      projectServers,
      ownServers,
      approval,
      sessionDisabled: sessionId ? this.sources.sessionDisabled(sessionId) : [],
      fromRosterHandle: !session && live !== null
    })
  }

  private readByHandle(path: string, disabledMcpjson: string[]): Promise<McpServerStatus[] | null> {
    const open = this.ports.agent.openMcpRosterHandle
    if (!open) return Promise.resolve(null)
    const pending = this.handleReads.get(path)
    if (pending) return pending
    const read = (async () => {
      let handle: McpRosterHandle | undefined
      try {
        handle = open({ cwd: path, disabledMcpjson, ...(this.sources.connectorsOff() ? { connectorsOff: true } : {}) })
        return await handle.settled()
      } catch {
        return null
      } finally {
        handle?.close()
      }
    })()
    this.handleReads.set(path, read)
    void read.then(() => this.handleReads.delete(path))
    return read
  }
}
