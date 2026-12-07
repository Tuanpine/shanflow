// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ownKeyTip } from '../../lib/keyHint'
import { siteParts } from './site-copy'
import { appNames, computerNote, isComputerCard } from './computer-copy'
import type {
  AutoDenialApproval,
  ChangeType,
  DangerKind,
  GateCancelReason,
  PermissionDecision,
  PermissionRequest
} from '@shared/protocol'

export type ApprovalStatus = 'pending' | 'allowed' | 'denied' | 'cancelled'

export const STDIN_NOTE = 'Sends input to a command that is already running.'
export const NETWORK_ANY_HOST = 'any host'
export const NETWORK_NOT_GRANTED = 'not granted'
export const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

export const APPROVE_ANYWAY = 'Approve anyway'
export const APPROVE_ANYWAY_TITLE = 'Reviewer still checks the retry'
export const APPROVAL_NOTE: Record<'sending' | AutoDenialApproval, string> = {
  sending: 'Sending…',
  recorded:
    'Approval sent — Codex’s reviewer still checks the retry. If the turn has ended, send a message to continue.',
  unavailable: 'Can’t approve — Codex no longer has this denial.'
}

export const keyTip = (n: number, tip: string) => ({ 'data-tip': tip, ...ownKeyTip({ key: String(n) }) })

export const commandText = (detail: string): string => detail.replace(/^\$ /, '')

const DANGERS: Record<DangerKind, { words: string; phrase: string; undone?: false }> = {
  egress: { words: 'leaves your machine', phrase: '', undone: false },
  'overwrites-disk': { words: 'overwrites a disk', phrase: 'erase' },
  'runs-downloaded-code': { words: 'runs code downloaded from the internet', phrase: 'run' },
  'deletes-files': { words: 'deletes files', phrase: 'delete' },
  'discards-work': { words: 'discards uncommitted work', phrase: 'discard' },
  'rewrites-history': { words: 'rewrites published history', phrase: 'force push' },
  'publishes-package': { words: 'publishes the package', phrase: 'publish' },
  'changes-server-data': { words: 'changes data on a server', phrase: 'send', undone: false },
  'stops-processes': { words: 'stops running processes', phrase: 'kill' },
  'changes-permissions': {
    words: 'changes permissions on every file below',
    phrase: 'change permissions',
    undone: false
  },
  'runs-as-root': { words: 'runs as root', phrase: 'run as root', undone: false },
  'runs-remote-trigger': { words: 'runs a remote trigger', phrase: 'run', undone: false },
  'changes-design-project': { words: 'changes the design project', phrase: 'sync', undone: false },
  'writes-outside-project': { words: 'writes outside this project', phrase: 'allow access' }
}

export const dangerToConfirm = (request: PermissionRequest): DangerKind | undefined =>
  request.danger === 'egress' ? undefined : request.danger

export const confirmPhrase = (danger: DangerKind): string => DANGERS[danger].phrase

export function dangerText(danger: DangerKind): string {
  const { words, undone } = DANGERS[danger]
  return undone === false ? `${words[0]!.toUpperCase()}${words.slice(1)}.` : `Can’t be undone: ${words}.`
}

export function grantsNetwork(request: PermissionRequest): boolean {
  const access = request.access ?? {}
  return access.network === true && !access.read?.length && !access.write?.length && !access.deny?.length
}

export function fileCount(request: PermissionRequest): number {
  const stated = /\d+/.exec(request.summary)
  return stated ? Number(stated[0]) : (request.files?.length ?? 0)
}

const ONE_FILE_ACTION: Partial<Record<ChangeType, string>> = { D: 'delete this file', R: 'move this file' }

function fileAction(request: PermissionRequest): string {
  const n = fileCount(request)
  if (n === 1) return ONE_FILE_ACTION[request.files?.[0]?.changeType ?? 'M'] ?? 'edit this file'
  return n ? `edit ${n} files` : 'edit these files'
}

export function approvalTitle(request: PermissionRequest, engine: string): string {
  return `Allow ${engine} to ${approvalAction(request)}?`
}

function approvalAction(request: PermissionRequest): string {
  switch (request.approvalKind) {
    case 'network':
      return 'reach this host'
    case 'fileChange':
      return fileAction(request)
    case 'permissions':
      return grantsNetwork(request) ? 'use the network' : 'access more files'
    case 'mcpTool':
      return mcpAction(request)
    case 'browserSite':
      return 'use this website'
    case 'browserScript':
      return 'run a script in this page'
    case 'browserUpload':
      return `upload to ${request.summary}`
    case 'terminal':
      return terminalAction(request)
    case undefined:
      return claudeAction(request.toolName)
    default:
      return request.stdin ? 'send input to this running command' : 'run this command'
  }
}

function mcpName(toolName: string): string | undefined {
  const m = /^mcp__(.+?)__(.+)$/.exec(toolName)
  return m ? `${m[1]} · ${m[2]}` : undefined
}

export const toolLabel = (toolName: string): string => mcpName(toolName) ?? toolName

function claudeAction(toolName: string): string {
  switch (toolName) {
    case 'Bash':
      return 'run this command'
    case 'Write':
      return 'write this file'
    case 'Edit':
    case 'MultiEdit':
    case 'NotebookEdit':
      return 'edit this file'
    case 'WebFetch':
      return 'fetch this page'
    case 'WebSearch':
      return 'search the web'
    case 'SandboxNetworkAccess':
      return 'reach this host'
    default:
      return `use ${toolLabel(toolName)}`
  }
}

const terminalTool = (request: PermissionRequest): string =>
  request.toolName.slice(request.toolName.lastIndexOf('__') + 2)

function terminalAction(request: PermissionRequest): string {
  switch (terminalTool(request)) {
    case 'open_terminal':
      return 'open a terminal'
    case 'send_keys':
      return `send keys to “${request.summary}”`
    default:
      return `run this in “${request.summary}”`
  }
}

function mcpAction(request: PermissionRequest): string {
  const server = request.mcp?.server ?? 'MCP'
  const tool = request.mcp?.tool
  return tool ? `use ${server} · ${tool}` : `use a ${server} tool`
}

export function cwdMeta(cwd: string): string {
  return cwd === '.' ? 'in the session folder' : `in ${cwd}`
}

export const isClaudeEdit = (request: PermissionRequest): boolean =>
  request.approvalKind === undefined && EDIT_TOOLS.has(request.toolName)

const ALLOWED: Record<Exclude<PermissionDecision, 'deny' | 'turn-off'>, string> = {
  'allow-once': 'Allowed once',
  'allow-turn': 'Allowed for this turn',
  'allow-session': 'Allowed for this session',
  'allow-all-commands': 'Allowed all commands for this session'
}

function allowedNote(request: PermissionRequest, decision: PermissionDecision | undefined): string {
  if (decision === 'allow-session' && isClaudeEdit(request)) return 'Switched to Accept edits'
  return ALLOWED[decision === undefined || decision === 'deny' || decision === 'turn-off' ? 'allow-once' : decision]
}

const firstLine = (text: string): string => {
  const cut = text.trim().indexOf('\n')
  return cut < 0 ? text.trim() : `${text.trim().slice(0, cut).trimEnd()} …`
}

export function noteDetail(request: PermissionRequest): string {
  if (isComputerCard(request)) return request.approvalKind === 'computerApps' ? appNames(request) : ''
  if (request.approvalKind === 'browserSite') {
    const { site, page } = siteParts(request.detail)
    return site + page
  }
  if (request.approvalKind === 'browserScript' || request.approvalKind === 'browserUpload') return request.summary
  return request.approvalKind === 'terminal' && terminalTool(request) === 'open_terminal'
    ? request.summary
    : firstLine(commandText(request.detail))
}

export const cancelledNote = (reason: GateCancelReason | undefined): string =>
  reason === 'resolved' ? 'Closed by Codex' : 'Cancelled — turn ended'

export function noteFor(
  request: PermissionRequest,
  status: ApprovalStatus,
  decision: PermissionDecision | undefined,
  cancelReason: GateCancelReason | undefined
): string {
  if (status !== 'cancelled' && isComputerCard(request)) return computerNote(request, status, decision)
  if (status === 'allowed') return allowedNote(request, decision)
  if (status === 'denied') return 'Denied'
  return cancelledNote(cancelReason)
}
