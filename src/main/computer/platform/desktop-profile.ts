// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Display } from 'electron'
import type { ComputerPermission } from '@shared/protocol'
import type { HelperChild } from './helper-rpc'
import type { KeyCombo } from './key-combo'

export interface DesktopProfile {
  readonly platform: 'darwin' | 'win32'
  spawnHelper(): HelperChild
  keyStroke(combo: KeyCombo): object
  unitsPerBound(display: Display): number
  missingPermissions(): ComputerPermission[]
  openPermissionPane(permission: ComputerPermission): Promise<void>
}
