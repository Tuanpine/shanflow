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

export const PERMISSION_NAME: Record<ComputerPermission, string> = {
  accessibility: 'Accessibility',
  screen: 'Screen Recording'
}

export const appNames = (request: PermissionRequest): string =>
  (request.computer?.apps ?? []).map((a) => a.name).join(', ')

export function computerTitle(request: PermissionRequest): string {
  switch (request.approvalKind) {
    case 'computerApps':
      return `Allow ${appNames(request)} for this session`
    case 'computerAccess':
      return `ShanFlow needs ${(request.computer?.missing ?? []).map((p) => PERMISSION_NAME[p]).join(' and ')} permission`
    default:
      return 'Turn on computer use?'
  }
}

export const enableLine = (engine: string): string =>
  `Lets ${engine} see your screen and use the mouse and keyboard in apps you allow.`

export const REOPEN_NOTE = 'macOS may ask you to reopen ShanFlow after Screen Recording.'

export interface ComputerButton {
  label: string
  decision: PermissionDecision
  primary?: true
  safe?: true
  tip?: string
}

export const COMPUTER_BUTTONS: Record<ComputerKind, ComputerButton[]> = {
  computerEnable: [
    { label: 'Turn on', decision: 'allow-session', primary: true },
    { label: 'Not now', decision: 'deny', safe: true },
    { label: 'Turn off', decision: 'turn-off', tip: 'Turns it off in Settings' }
  ],
  computerApps: [
    { label: 'Allow for this session', decision: 'allow-session', primary: true },
    { label: 'Deny', decision: 'deny', safe: true }
  ],
  computerAccess: [
    { label: 'Try again', decision: 'allow-once', primary: true },
    { label: 'Cancel', decision: 'deny', safe: true }
  ]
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
