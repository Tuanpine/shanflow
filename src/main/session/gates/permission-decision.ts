// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ApprovalFacts, ApprovalKind, PermissionDecision, PermissionRequest } from '@shared/protocol'
import type { EngineApproval, PermissionOutcome, PermissionScope, ToolPermissionRequest } from '../../ports'
import { needsConfirm } from '../../tool-danger'
import { commandPrefix } from '../../command-prefix'
import { isCommandTool } from './card-grants'
import { claudeCard } from './claude-card'

export interface PermissionRequestArgs extends ToolPermissionRequest {
  sessionId: string
  projectPath: string
  summary: string
  detail: string
  kind?: 'plan' | 'permission' | undefined
}

const SITE_SCOPES: Partial<Record<PermissionDecision, PermissionScope>> = {
  'allow-turn': 'turn',
  'allow-session': 'session'
}

export function outcomeFor(decision: PermissionDecision, engine: boolean, site = false): PermissionOutcome {
  if (decision === 'deny') return { decision: 'deny', classification: 'user_reject' }
  if (decision === 'turn-off') return { decision: 'deny', classification: 'user_reject', turnedOff: true }
  if (!engine) return { decision: 'allow', classification: 'user_temporary' }
  return { decision: 'allow', classification: 'user_temporary', scope: (site && SITE_SCOPES[decision]) || 'once' }
}

const DECISIONS = new Set<PermissionDecision>([
  'allow-once',
  'allow-turn',
  'allow-session',
  'allow-all-commands',
  'deny',
  'turn-off'
])

export function validated(decision: PermissionDecision, request: PermissionRequest): PermissionDecision {
  if (!DECISIONS.has(decision)) return 'deny'
  if (decision === 'turn-off') return request.approvalKind === 'computerEnable' ? 'turn-off' : 'deny'
  if (decision === 'deny' || needsConfirm(request.danger)) return decision === 'deny' ? 'deny' : 'allow-once'
  let d = decision
  if (d === 'allow-all-commands' && !isCommandTool(request.toolName)) d = 'allow-session'
  if ((d === 'allow-session' || d === 'allow-all-commands') && request.canSession === false) d = 'allow-once'
  if (d === 'allow-turn' && request.canTurn === false) d = 'allow-once'
  return d
}

export function permissionArgs(
  sessionId: string,
  projectPath: string,
  req: ToolPermissionRequest
): PermissionRequestArgs {
  const { approval } = req
  const card = approval ? { summary: approval.summary, detail: approval.detail } : claudeCard(req.toolName, req.input)
  return { ...req, ...card, sessionId, projectPath }
}

function approvalFacts(
  approval: EngineApproval | undefined,
  toolName: string,
  input: Record<string, unknown>
): ApprovalFacts & { approvalKind?: ApprovalKind } {
  const { summary: _summary, detail: _detail, ...facts } = approval ?? { summary: '', detail: '' }
  const command =
    isCommandTool(toolName) && !approval?.stdin && typeof input.command === 'string'
      ? commandPrefix(input.command)
      : undefined
  return { canTurn: true, canSession: true, ...facts, ...(command ? { commandPrefix: command } : {}) }
}

export function requestOf(id: string, args: PermissionRequestArgs): PermissionRequest {
  return {
    id,
    toolName: args.toolName,
    summary: args.summary,
    detail: args.detail,
    ...(args.danger !== undefined ? { danger: args.danger } : {}),
    ...(args.kind !== undefined ? { kind: args.kind } : {}),
    input: args.input,
    ...(args.agentId !== undefined ? { agentId: args.agentId } : {}),
    ...(args.escalationReason !== undefined ? { escalationReason: args.escalationReason } : {}),
    ...approvalFacts(args.approval, args.toolName, args.input)
  }
}

export const isAutoAllowable = (args: PermissionRequestArgs): boolean =>
  args.kind !== 'plan' && args.approval === undefined && !needsConfirm(args.danger)
