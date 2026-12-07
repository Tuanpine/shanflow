// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_SERVER, CODEX_BUS_SERVER, COMPUTER_SERVER, TERMINAL_SERVER } from '../../app-mcp-names'
import { logger } from '../../platform/logger'
import { isMcpToolApproval } from '../approval-map'
import { failClosedReply } from '../server-requests'
import type { ServerRequest } from '../server/protocol/ServerRequest'
import type { McpServerElicitationRequestResponse } from '../server/protocol/v2/McpServerElicitationRequestResponse'
import type { ServerRequestReply } from '../server/rpc'

const log = logger('codex/bus-approval')

const APP_SERVERS: ReadonlySet<string> = new Set([CODEX_BUS_SERVER, BROWSER_SERVER, TERMINAL_SERVER, COMPUTER_SERVER])

const ACCEPT_ONCE: ServerRequestReply = { result: { action: 'accept', content: {}, _meta: null } satisfies McpServerElicitationRequestResponse }

export function busApproval(req: ServerRequest, rootThreadId: string | undefined): ServerRequestReply | undefined {
  if (req.method !== 'mcpServer/elicitation/request' || !APP_SERVERS.has(req.params.serverName)) return undefined
  if (isMcpToolApproval(req.params) && req.params.threadId === rootThreadId) return ACCEPT_ONCE
  log.warn(`${req.params.serverName} elicitation ${JSON.stringify(req.id)} on thread ${req.params.threadId} declined`)
  return failClosedReply(req)
}
