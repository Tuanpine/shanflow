// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../platform/logger'
import type { ServerRequest } from './server/protocol/ServerRequest'
import type { CommandExecutionRequestApprovalResponse } from './server/protocol/v2/CommandExecutionRequestApprovalResponse'
import type { FileChangeRequestApprovalResponse } from './server/protocol/v2/FileChangeRequestApprovalResponse'
import type { McpServerElicitationRequestResponse } from './server/protocol/v2/McpServerElicitationRequestResponse'
import type { PermissionsRequestApprovalResponse } from './server/protocol/v2/PermissionsRequestApprovalResponse'
import type { ToolRequestUserInputResponse } from './server/protocol/v2/ToolRequestUserInputResponse'
import { METHOD_NOT_FOUND, type ServerRequestReply } from './server/rpc'
import { threadIdOf } from './thread-router'

const log = logger('codex/server-requests')

const NOT_SUPPORTED = 'Not supported by this client'

export function failClosedReply(req: ServerRequest): ServerRequestReply {
  const result = declineResult(req)
  log.info(`${req.method} (thread ${threadIdOf(req) ?? '—'}): ${result === undefined ? 'unsupported' : 'declined'}`)
  return result === undefined ? { error: { code: METHOD_NOT_FOUND, message: NOT_SUPPORTED } } : { result }
}

function declineResult(req: ServerRequest): unknown {
  switch (req.method) {
    case 'item/commandExecution/requestApproval':
      return { decision: 'decline' } satisfies CommandExecutionRequestApprovalResponse
    case 'item/fileChange/requestApproval':
      return { decision: 'decline' } satisfies FileChangeRequestApprovalResponse
    case 'item/permissions/requestApproval':
      return { permissions: {}, scope: 'turn' } satisfies PermissionsRequestApprovalResponse
    case 'item/tool/requestUserInput':
      return { answers: {} } satisfies ToolRequestUserInputResponse
    case 'mcpServer/elicitation/request':
      return { action: 'decline', content: null, _meta: null } satisfies McpServerElicitationRequestResponse
    default:
      return undefined
  }
}
