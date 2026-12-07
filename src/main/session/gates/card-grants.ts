// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ApprovalKind, PermissionRequest } from '@shared/protocol'
import { commandPrefix } from '../../command-prefix'
import { SANDBOX_NETWORK } from './claude-card'

export type GrantScope = 'turn' | 'session'

export const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

const UNGRANTED: ReadonlySet<ApprovalKind | undefined> = new Set<ApprovalKind>(['computerEnable', 'computerApps', 'computerAccess'])

const COMMAND_TOOLS = new Set(['Bash', 'codex:command'])

const record = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {}
const text = (v: unknown): string => (typeof v === 'string' ? v : '')

export const isCommandTool = (toolName: string): boolean => COMMAND_TOOLS.has(toolName)

function commandKeys(command: string): string[] {
  const prefix = commandPrefix(command)
  return prefix ? [`prefix:${prefix}`] : [`exact:${command.trim()}`]
}

function grantKeys(request: PermissionRequest): string[] {
  const input = record(request.input)
  const tool = request.toolName
  if (request.stdin) return [`stdin\n${text(input.command)}`]
  if (isCommandTool(tool)) return commandKeys(text(input.command)).map((k) => `${tool}\n${k}`)
  if (EDIT_TOOLS.has(tool)) return ['edits']
  switch (request.approvalKind) {
    case 'fileChange':
      return (Array.isArray(input.paths) ? input.paths : []).map((p) => `file\n${text(p)}`)
    case 'network':
      return [`host\n${text(input.host)}`]
    case 'permissions':
      return [`access\n${request.detail}`]
    case 'mcpTool':
      return [`mcp\n${text(input.server)}\n${text(input.tool)}`]
    case 'browserScript':
    case 'browserUpload':
    case 'terminal':
      return [request.approvalKind]
    default:
      return tool === SANDBOX_NETWORK ? [`host\n${text(input.host)}`] : [`tool\n${tool}`]
  }
}

function covered(request: PermissionRequest, held: Set<string>): boolean {
  const tool = request.toolName
  if (!isCommandTool(tool) || request.stdin) {
    const keys = grantKeys(request)
    return keys.length > 0 && keys.every((k) => held.has(k))
  }
  const command = text(record(request.input).command).trim()
  const prefix = commandPrefix(command)
  return (
    held.has(`${tool}\nall`) ||
    held.has(`${tool}\nexact:${command}`) ||
    (!!prefix && held.has(`${tool}\nprefix:${prefix}`))
  )
}

export class CardGrants {
  private readonly turn = new Map<string, Set<string>>()
  private readonly session = new Map<string, Set<string>>()

  public grant(sessionId: string, scope: GrantScope, request: PermissionRequest): void {
    if (UNGRANTED.has(request.approvalKind)) return
    this.add(scope, sessionId, grantKeys(request))
  }

  public grantAllCommands(sessionId: string, toolName: string): void {
    this.add('session', sessionId, [`${toolName}\nall`])
  }

  public allows(sessionId: string, request: PermissionRequest): boolean {
    const held = new Set([...(this.turn.get(sessionId) ?? []), ...(this.session.get(sessionId) ?? [])])
    return held.size > 0 && covered(request, held)
  }

  public endTurn(sessionId: string): void {
    this.turn.delete(sessionId)
  }

  public revoke(sessionId: string): void {
    this.turn.delete(sessionId)
    this.session.delete(sessionId)
  }

  private add(scope: GrantScope, sessionId: string, keys: string[]): void {
    const sets = scope === 'turn' ? this.turn : this.session
    const set = sets.get(sessionId) ?? new Set<string>()
    for (const key of keys) set.add(key)
    sets.set(sessionId, set)
  }
}
