// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  ApprovalKind,
  ComputerAppWarning,
  ComputerPermission,
  PermissionDecision,
  PermissionRequest
} from '@shared/protocol'
import type { ApprovalStatus } from './approval-copy'

export type ComputerKind = Extract<ApprovalKind, 'computerEnable' | 'computerApps' | 'computerAccess'>

const KINDS: ReadonlySet<ApprovalKind | undefined> = new Set<ComputerKind>(['computerEnable', 'computerApps', 'computerAccess'])

export const isComputerCard = (request: PermissionRequest): boolean => KINDS.has(request.approvalKind)

export const APP_WARNING: Record<ComputerAppWarning, string> = {
  'runs-commands': 'can run commands',
  files: 'can open, change or delete any file',
  'system-settings': 'can change system settings',
  passwords: 'can see your passwords'
}

export const PERMISSIONS: readonly ComputerPermission[] = ['accessibility', 'screen']

export const PERMISSION_NAME: Record<ComputerPermission, string> = {
  accessibility: 'Accessibility',
  screen: 'Screen Recording'
}

export const PERMISSION_FOR: Record<ComputerPermission, string> = {
  accessibility: 'Lets it click and type',
  screen: 'Lets it see the screen'
}

export const paneTip = (p: ComputerPermission): string => `Opens System Settings › Privacy & Security › ${PERMISSION_NAME[p]}`

export const REOPEN_LINE = 'After you turn it on, quit and reopen ShanFlow.'

export const appNames = (request: PermissionRequest): string =>
  (request.computer?.apps ?? []).map((a) => a.name).join(', ')

export function computerTitle(request: PermissionRequest): string {
  switch (request.approvalKind) {
    case 'computerApps':
      return `Allow ${appNames(request)} for this session`
    case 'computerAccess':
      return 'Computer use needs two macOS permissions'
    default:
      return 'Turn on computer use?'
  }
}

export const enableLine = (engine: string): string =>
  `Lets ${engine} see your screen and use the mouse and keyboard in apps you allow.`

export type ComputerButton = {
  label: string
  primary?: true
  safe?: true
  tip?: string
} & ({ decision: PermissionDecision } | { reopen: true })

const TRY_AGAIN: ComputerButton = { label: 'Try again', decision: 'allow-once', primary: true, tip: 'Check again' }
const REOPEN: ComputerButton = { label: 'Quit and reopen', reopen: true, primary: true, tip: 'ShanFlow reopens with Screen Recording on' }
const CANCEL: ComputerButton = { label: 'Cancel', decision: 'deny', safe: true }

const COMPUTER_BUTTONS: Record<Exclude<ComputerKind, 'computerAccess'>, ComputerButton[]> = {
  computerEnable: [
    { label: 'Turn on', decision: 'allow-session', primary: true },
    { label: 'Not now', decision: 'deny', safe: true },
    { label: 'Turn off', decision: 'turn-off', tip: 'Turns it off in Settings' }
  ],
  computerApps: [
    { label: 'Allow for this session', decision: 'allow-session', primary: true },
    { label: 'Deny', decision: 'deny', safe: true }
  ]
}

export function computerButtons(request: PermissionRequest): ComputerButton[] {
  const kind = request.approvalKind as ComputerKind
  if (kind !== 'computerAccess') return COMPUTER_BUTTONS[kind]
  const missing = request.computer?.missing ?? []
  const reopenOnly = missing.length === 1 && missing[0] === 'screen'
  return [reopenOnly ? REOPEN : TRY_AGAIN, CANCEL]
}

export function computerNote(request: PermissionRequest, status: ApprovalStatus, decision?: PermissionDecision): string {
  const allowed = status === 'allowed'
  switch (request.approvalKind) {
    case 'computerEnable':
      if (allowed) return 'Turned on computer use'
      return decision === 'turn-off' ? 'Turned off computer use' : 'Not now'
    case 'computerAccess':
      return allowed ? 'Tried again' : 'Cancelled'
    default:
      return allowed ? 'Allowed for this session' : 'Denied'
  }
}
