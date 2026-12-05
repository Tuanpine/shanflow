// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createSdkMcpServer, type McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import type { AppToolServer } from '../ports/app-tool-host'
import { BROWSER_SERVER } from '../app-mcp-names'
import { sdkTools } from './app-tool-sdk'

export const BROWSER_TOOL_RULE = `mcp__${BROWSER_SERVER}__*`

export const CHROME_TOOL_RULE = 'mcp__claude-in-chrome__*'

const TOOL_TIMEOUT_MS = 86_400_000

export function createBrowserServer(
  appTools: readonly AppToolServer[],
  sessionId: string
): McpSdkServerConfigWithInstance | undefined {
  const browser = appTools.find((server) => server.name === BROWSER_SERVER)
  return (
    browser &&
    createSdkMcpServer({
      name: BROWSER_SERVER,
      version: '1.0.0',
      timeout: TOOL_TIMEOUT_MS,
      tools: sdkTools(browser, sessionId)
    })
  )
}
