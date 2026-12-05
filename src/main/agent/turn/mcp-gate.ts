// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Query, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import type { InputQueue } from '../../input-queue'
import { waitForMcpReady, type McpStatusLite } from '../mcp-ready'
import { logger } from '../../platform/logger'

const tlog = logger('agent/turn')

export interface McpGateDeps {
  sessionId: string
  input: InputQueue<SDKUserMessage>
  abort: AbortController
  expected: string[]
}

export async function awaitMcpGate(gate: McpGateDeps, handle: Query): Promise<void> {
  const tag = `[${gate.sessionId.slice(0, 8)}]`
  const outcome = await waitForMcpReady({
    getStatus: async () => ((await handle.mcpServerStatus()) ?? []) as McpStatusLite[],
    aborted: () => gate.abort.signal.aborted,
    expected: gate.expected,
    log: (m) => tlog.debug(`${tag} ${m}`)
  })
  if (outcome === 'timeout') tlog.warn(`${tag} MCP not settled — sending anyway (may cold-miss cache)`)
  if (outcome !== 'aborted' && !gate.abort.signal.aborted) gate.input.release()
}
