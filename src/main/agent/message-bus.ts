// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createSdkMcpServer } from '@anthropic-ai/claude-agent-sdk'
import type { AppToolServer } from '../ports/app-tool-host'
import { MESSAGE_BUS_SERVER } from '../app-mcp-names'
import { sdkTools } from './app-tool-sdk'

export function createMessageBus(appTools: readonly AppToolServer[], sessionId: string) {
  const bus = appTools.filter((server) => server.name === MESSAGE_BUS_SERVER)
  return createSdkMcpServer({
    name: MESSAGE_BUS_SERVER,
    version: '1.0.0',
    tools: bus.flatMap((server) => sdkTools(server, sessionId))
  })
}
