// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { spawn } from 'child_process'
import { join } from 'path'
import type { DesktopProfile } from './desktop-profile'
import type { HelperChild } from './helper-rpc'
import { winKeyStroke } from './win-keys'
import { WIN_BOOTSTRAP, WIN_HELPER_SCRIPT } from './win-script'

const POWERSHELL = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')

function spawnPowerShell(): HelperChild {
  const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', WIN_BOOTSTRAP]
  const child = spawn(POWERSHELL, args, { stdio: 'pipe', windowsHide: true })
  child.stdin.write(`${Buffer.from(WIN_HELPER_SCRIPT, 'utf8').toString('base64')}\n`)
  return child
}

export const winProfile: DesktopProfile = {
  platform: 'win32',
  spawnHelper: spawnPowerShell,
  keyStroke: winKeyStroke,
  unitsPerBound: (display) => display.scaleFactor,
  missingPermissions: () => [],
  openPermissionPane: () => Promise.resolve()
}
