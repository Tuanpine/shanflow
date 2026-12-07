// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createSdkMcpServer, type HookCallbackMatcher, type McpSdkServerConfigWithInstance } from '@anthropic-ai/claude-agent-sdk'
import type { AppToolServer } from '../ports/app-tool-host'
import { COMPUTER_SERVER } from '../app-mcp-names'
import { CHILD_REFUSAL } from '../computer/errors'
import { sdkTools } from './app-tool-sdk'

export const COMPUTER_TOOL_RULE = `mcp__${COMPUTER_SERVER}__*`

const TOOL_PREFIX = `mcp__${COMPUTER_SERVER}__`

export const COMPUTER_SUBAGENT_GUARD: HookCallbackMatcher = {
  matcher: `${TOOL_PREFIX}.*`,
  hooks: [
    async (input) =>
      input.hook_event_name === 'PreToolUse' && input.agent_id && input.tool_name.startsWith(TOOL_PREFIX)
        ? { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: CHILD_REFUSAL } }
        : { continue: true }
  ]
}

const TOOL_TIMEOUT_MS = 86_400_000

export function createComputerServer(
  appTools: readonly AppToolServer[],
  sessionId: string
): McpSdkServerConfigWithInstance | undefined {
  const computer = appTools.find((server) => server.name === COMPUTER_SERVER)
  return (
    computer &&
    createSdkMcpServer({
      name: COMPUTER_SERVER,
      version: '1.0.0',
      timeout: TOOL_TIMEOUT_MS,
      tools: sdkTools(computer, sessionId)
    })
  )
}
