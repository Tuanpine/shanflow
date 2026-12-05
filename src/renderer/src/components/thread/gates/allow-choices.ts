// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionDecision, PermissionRequest } from '@shared/protocol'
import { fileCount, grantsNetwork, isClaudeEdit, toolLabel } from './approval-copy'

export const MORE_WAYS = 'More ways to allow'

export interface ScopeLine {
  lead: string
  code?: string
  tail: string
}

export interface ScopeItem {
  decision: PermissionDecision
  label: string
  line: ScopeLine
  apart?: true
  mode?: 'acceptEdits'
}

const isCommand = (request: PermissionRequest): boolean =>
  !request.stdin &&
  (request.approvalKind === 'command' || (request.approvalKind === undefined && request.toolName === 'Bash'))

function grantNoun(request: PermissionRequest): Omit<ScopeLine, 'tail'> {
  if (isCommand(request))
    return request.commandPrefix ? { lead: 'Allow ', code: request.commandPrefix } : { lead: 'Allow this command' }
  switch (request.approvalKind) {
    case 'command':
      return { lead: 'Allow input to this command' }
    case 'fileChange':
      return { lead: fileCount(request) === 1 ? 'Allow edits to this file' : 'Allow edits to these files' }
    case 'network':
      return { lead: 'Allow this host' }
    case 'permissions':
      return { lead: grantsNetwork(request) ? 'Allow the network' : 'Allow more access' }
    case 'mcpTool':
      return { lead: 'Allow this tool' }
    case 'browserSite':
      return { lead: 'Allow this site' }
    case 'browserScript':
      return { lead: 'Allow scripts on local pages' }
    case 'browserUpload':
      return { lead: 'Allow uploads' }
    case 'terminal':
      return { lead: 'Allow terminals' }
    default:
      return request.toolName === 'SandboxNetworkAccess'
        ? { lead: 'Allow this host' }
        : { lead: 'Allow ', code: toolLabel(request.toolName) }
  }
}

function onceNoun(request: PermissionRequest): string {
  if (isCommand(request)) return 'this command'
  if (isClaudeEdit(request)) return 'this edit'
  switch (request.approvalKind) {
    case 'command':
      return 'this input'
    case 'fileChange':
      return fileCount(request) === 1 ? 'this edit' : 'these edits'
    case 'browserSite':
      return 'this page'
    case 'browserScript':
      return 'this script'
    case 'browserUpload':
      return 'this upload'
    default:
      return 'this request'
  }
}

const UNTIL_TURN = ' until this turn ends'

export const lineText = (line: ScopeLine): string => `${line.lead}${line.code ?? ''}${line.tail}`

export function allowChoices(
  request: PermissionRequest,
  span = 'this session'
): { primary: ScopeItem; items: ScopeItem[] } {
  const once: ScopeItem = {
    decision: 'allow-once',
    label: 'Allow once',
    line: { lead: `Allow ${onceNoun(request)}`, tail: ' this time only' }
  }
  if (isClaudeEdit(request)) {
    return {
      primary: {
        decision: 'allow-session',
        label: 'Allow this session',
        line: { lead: 'Switches this session to Accept edits', tail: '' },
        mode: 'acceptEdits'
      },
      items: [
        once,
        { decision: 'allow-turn', label: 'Allow this turn', line: { lead: 'Allow all edits', tail: UNTIL_TURN } }
      ]
    }
  }
  const noun = grantNoun(request)
  const turn: ScopeItem[] =
    request.canTurn === false
      ? []
      : [{ decision: 'allow-turn', label: 'Allow this turn', line: { ...noun, tail: UNTIL_TURN } }]
  if (request.canSession === false) return { primary: once, items: turn }
  const primary: ScopeItem = {
    decision: 'allow-session',
    label: 'Allow this session',
    line: { ...noun, tail: ` in ${span}` }
  }
  const all: ScopeItem[] = isCommand(request)
    ? [
        {
          decision: 'allow-all-commands',
          label: 'Allow all commands',
          line: { lead: 'Allow every command in this session', tail: '' },
          apart: true
        }
      ]
    : []
  return { primary, items: [once, ...turn, ...all] }
}
