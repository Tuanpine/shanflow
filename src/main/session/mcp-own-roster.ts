// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ENGINE_NAME } from '@shared/engines'
import type { ExternalEngine, McpCapabilities, McpRoster } from '@shared/protocol'
import type { EngineMcpRoster } from '../ports'

export interface OwnRoster {
  engine: ExternalEngine
  port: EngineMcpRoster | undefined
  cwd: string
  thread?: string | undefined
}

const NO_MCP: McpCapabilities = {
  hasProjectApproval: false,
  pushesStatus: false,
  connectorKind: null,
  toggleApplies: 'nextOpen',
  disableTiers: [],
  signOut: false,
  addServer: false,
  testConnection: false
}

export const noRoster = (engine: ExternalEngine): McpRoster => ({ engine, capabilities: NO_MCP, freshness: 'config-only', servers: [] })

export function portOf(own: OwnRoster): EngineMcpRoster {
  if (!own.port) throw new Error(`${ENGINE_NAME[own.engine]} has no MCP servers in ShanFlow.`)
  return own.port
}
