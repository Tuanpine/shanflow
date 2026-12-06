// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { posix, win32 } from 'node:path'
import { AGY_INSTALL_FAILED } from '@shared/protocol'
import { AGY_INSTALL_CMD } from '@shared/antigravity'
import type { PtyCommand } from '../../ports'

export interface SetupInput {
  platform: NodeJS.Platform
  home: string
  localAppData: string | undefined
}

export function installedAgyPath({ platform, home, localAppData }: SetupInput): string {
  if (platform !== 'win32') return posix.join(home, '.local', 'bin', 'agy')
  return win32.join(localAppData ?? win32.join(home, 'AppData', 'Local'), 'agy', 'bin', 'agy.exe')
}

export function agySetupCommand(input: SetupInput): PtyCommand {
  const agy = installedAgyPath(input)
  return input.platform === 'win32' ? windowsCommand(agy) : posixCommand(agy)
}

function posixCommand(agy: string): PtyCommand {
  const lines = [
    'set -o pipefail',
    `echo '$ ${AGY_INSTALL_CMD.posix}'`,
    AGY_INSTALL_CMD.posix,
    `[ -x "$1" ] || exit ${AGY_INSTALL_FAILED}`,
    'echo',
    `echo '$ agy acp --login'`,
    'exec "$1" acp --login'
  ]
  return { file: '/bin/bash', args: ['-c', lines.join('\n'), 'bash', agy] }
}

function windowsCommand(agy: string): PtyCommand {
  const lines = [
    `$a = '${agy.replace(/'/g, "''")}'`,
    `Write-Host '> ${AGY_INSTALL_CMD.windows}'`,
    `try { ${AGY_INSTALL_CMD.windows} } catch { Write-Host $_ }`,
    `if (-not (Test-Path $a)) { exit ${AGY_INSTALL_FAILED} }`,
    'Write-Host',
    `Write-Host '> agy acp --login'`,
    '& $a acp --login',
    'exit $LASTEXITCODE'
  ]
  return { file: 'powershell.exe', args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', lines.join('; ')] }
}
