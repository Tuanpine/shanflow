// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createSdkMcpServer, type McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import type { AppToolServer } from '../ports/app-tool-host'
import { TERMINAL_SERVER } from '../app-mcp-names'
import { sdkTools } from './app-tool-sdk'

export const TERMINAL_TOOL_RULE = `mcp__${TERMINAL_SERVER}__*`

const TOOL_TIMEOUT_MS = 86_400_000

export function createTerminalServer(
  appTools: readonly AppToolServer[],
  sessionId: string
): McpSdkServerConfigWithInstance | undefined {
  const terminals = appTools.find((server) => server.name === TERMINAL_SERVER)
  return (
    terminals &&
    createSdkMcpServer({
      name: TERMINAL_SERVER,
      version: '1.0.0',
      timeout: TOOL_TIMEOUT_MS,
      tools: sdkTools(terminals, sessionId)
    })
  )
}
