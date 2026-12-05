// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentRun, McpRosterHandle, Ports } from '../ports'

export type McpRuntime = Pick<
  AgentRun,
  'mcpServerStatus' | 'reconnectMcpServer' | 'toggleMcpServer' | 'mcpAuthenticate' | 'mcpClearAuth'
>

export interface McpHandleSources {
  runs(projectId: string): AgentRun[]
  rejectedMcpjson(projectPath: string): Promise<string[]>
  connectorsOff(): boolean
}

const asRuntime = (h: McpRosterHandle): McpRuntime => ({
  mcpServerStatus: () => h.status(),
  reconnectMcpServer: (n) => h.reconnect(n),
  toggleMcpServer: (n, e) => h.toggle(n, e),
  mcpAuthenticate: (n) => h.authenticate(n),
  mcpClearAuth: (n) => h.clearAuth(n)
})

export async function toggleAll(handles: McpRuntime[], names: string[], enabled: boolean): Promise<string[]> {
  const refused: string[] = []
  for (const name of names) {
    const results = await Promise.allSettled(
      handles.map(async (h) => {
        if (!h.toggleMcpServer) throw new Error('no toggle')
        await h.toggleMcpServer(name, enabled)
      })
    )
    if (!results.some((r) => r.status === 'fulfilled')) refused.push(name)
  }
  return refused
}

export class McpProjectHandles {
  private readonly shared = new Map<string, { handle: Promise<McpRosterHandle>; users: number }>()

  public constructor(
    private readonly ports: Pick<Ports, 'agent'>,
    private readonly sources: McpHandleSources
  ) {}

  public async use<T>(
    projectId: string,
    projectPath: string,
    call: (first: McpRuntime, others: McpRuntime[]) => Promise<T>
  ): Promise<T> {
    const [first, ...others] = this.sources.runs(projectId)
    if (first) return call(first, others)
    return this.useHandle(projectPath, (h) => call(h, []))
  }

  public async useHandle<T>(projectPath: string, call: (handle: McpRuntime) => Promise<T>): Promise<T> {
    const handle = this.acquire(projectPath)
    try {
      return await call(asRuntime(await handle))
    } finally {
      this.release(projectPath)
    }
  }

  private acquire(projectPath: string): Promise<McpRosterHandle> {
    let entry = this.shared.get(projectPath)
    if (!entry) {
      entry = { handle: this.open(projectPath), users: 0 }
      this.shared.set(projectPath, entry)
    }
    entry.users++
    return entry.handle
  }

  private release(projectPath: string): void {
    const entry = this.shared.get(projectPath)
    if (!entry || --entry.users > 0) return
    this.shared.delete(projectPath)
    entry.handle.then((h) => h.close(), () => {})
  }

  private async open(projectPath: string): Promise<McpRosterHandle> {
    const open = this.ports.agent.openMcpRosterHandle
    if (!open) throw new Error('no engine to reach MCP servers through')
    const disabledMcpjson = await this.sources.rejectedMcpjson(projectPath)
    const handle = open({ cwd: projectPath, disabledMcpjson, ...(this.sources.connectorsOff() ? { connectorsOff: true } : {}) })
    await handle.settled().catch(() => [])
    return handle
  }
}
