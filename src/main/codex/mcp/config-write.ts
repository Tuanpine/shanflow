// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ServerAccess } from '../m3-seams'

export type McpToggleTarget = { server: string } | { app: string }

export const KEY_SEGMENT = /^[A-Za-z0-9_-]+$/

function segment(name: string): string {
  if (!KEY_SEGMENT.test(name)) throw new Error(`refusing a config write for the MCP name ${JSON.stringify(name)}`)
  return name
}

export function enabledKeyPath(target: McpToggleTarget): string {
  return 'server' in target ? `mcp_servers.${segment(target.server)}.enabled` : `apps.${segment(target.app)}.enabled`
}

export class CodexMcpConfig {
  public constructor(private readonly access: Pick<ServerAccess, 'ensure'>) {}

  public async setEnabled(target: McpToggleTarget, enabled: boolean): Promise<void> {
    const keyPath = enabledKeyPath(target)
    const { rpc } = await this.access.ensure()
    await rpc.request('config/value/write', { keyPath, value: enabled, mergeStrategy: 'upsert', filePath: null, expectedVersion: null })
  }
}
