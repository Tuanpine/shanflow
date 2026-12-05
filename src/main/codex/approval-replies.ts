// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ElicitationAnswer } from '@shared/protocol'
import type { PermissionOutcome } from '../ports'
import { networkOnly } from './approval-facts'
import type { ApprovalRequest } from './approval-map'
import type { ServerRequestReply } from './server/rpc'
import type { CommandExecutionRequestApprovalResponse } from './server/protocol/v2/CommandExecutionRequestApprovalResponse'
import type { FileChangeRequestApprovalResponse } from './server/protocol/v2/FileChangeRequestApprovalResponse'
import type { GrantedPermissionProfile } from './server/protocol/v2/GrantedPermissionProfile'
import type { McpServerElicitationRequestResponse } from './server/protocol/v2/McpServerElicitationRequestResponse'
import type { PermissionsRequestApprovalResponse } from './server/protocol/v2/PermissionsRequestApprovalResponse'
import type { RequestPermissionProfile } from './server/protocol/v2/RequestPermissionProfile'
import type { ToolRequestUserInputResponse } from './server/protocol/v2/ToolRequestUserInputResponse'
import type { UserInputRequest } from './user-input'

const MCP_ACCEPT: McpServerElicitationRequestResponse = { action: 'accept', content: {}, _meta: null }
const MCP_DECLINE: McpServerElicitationRequestResponse = { action: 'decline', content: null, _meta: null }
const MCP_CANCEL: McpServerElicitationRequestResponse = { action: 'cancel', content: null, _meta: null }
const NO_GRANT: PermissionsRequestApprovalResponse = { permissions: {}, scope: 'turn' }

const command = (decision: CommandExecutionRequestApprovalResponse['decision']): ServerRequestReply => ({
  result: { decision } satisfies CommandExecutionRequestApprovalResponse
})

export function granted(p: RequestPermissionProfile): GrantedPermissionProfile {
  if (networkOnly(p)) return { network: { enabled: true } }
  return p.fileSystem ? { fileSystem: p.fileSystem } : {}
}

export function approvalReply(req: ApprovalRequest, outcome: PermissionOutcome): ServerRequestReply {
  const allow = outcome.decision === 'allow'
  switch (req.method) {
    case 'item/commandExecution/requestApproval':
      return command(allow ? 'accept' : 'decline')
    case 'item/fileChange/requestApproval':
      return { result: { decision: allow ? 'accept' : 'decline' } satisfies FileChangeRequestApprovalResponse }
    case 'item/permissions/requestApproval':
      return { result: allow ? { permissions: granted(req.params.permissions), scope: 'turn' } : NO_GRANT }
    case 'mcpServer/elicitation/request':
      return { result: allow ? MCP_ACCEPT : MCP_DECLINE }
  }
}

export function elicitationReply(answer: ElicitationAnswer): ServerRequestReply {
  const result: McpServerElicitationRequestResponse =
    answer.action === 'accept' ? { action: 'accept', content: answer.content ?? {}, _meta: null } : { action: answer.action, content: null, _meta: null }
  return { result }
}

export function killReply(req: ApprovalRequest | UserInputRequest): ServerRequestReply {
  switch (req.method) {
    case 'item/commandExecution/requestApproval':
      return command('cancel')
    case 'item/fileChange/requestApproval':
      return { result: { decision: 'cancel' } satisfies FileChangeRequestApprovalResponse }
    case 'item/permissions/requestApproval':
      return { result: NO_GRANT }
    case 'mcpServer/elicitation/request':
      return { result: MCP_CANCEL }
    case 'item/tool/requestUserInput':
      return { result: { answers: {} } satisfies ToolRequestUserInputResponse }
  }
}
