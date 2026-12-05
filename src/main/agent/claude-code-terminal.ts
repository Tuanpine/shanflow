// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { homedir } from 'os'
import { join } from 'path'
import { CLAUDE_INSTALL_FAILED as INSTALL_FAILED } from '@shared/protocol'

const MAC_INSTALL = 'curl -fsSL https://claude.ai/install.sh | bash'
const WIN_INSTALL = 'irm https://claude.ai/install.ps1 | iex'

export function signInCommand(claudeCode: string | undefined, platform: NodeJS.Platform = process.platform): { file: string; args: string[] } {
  return platform === 'win32' ? windowsCommand(claudeCode) : posixCommand(claudeCode)
}

function posixCommand(claudeCode: string | undefined): { file: string; args: string[] } {
  const lines = ['set -o pipefail']
  if (claudeCode === undefined) {
    lines.push(`echo '$ ${MAC_INSTALL}'`, MAC_INSTALL, `[ -x "$1" ] || exit ${INSTALL_FAILED}`, 'echo')
  }
  lines.push(`echo '$ claude auth login'`, 'exec "$1" auth login')
  return { file: '/bin/bash', args: ['-c', lines.join('\n'), 'bash', claudeCode ?? join(homedir(), '.local', 'bin', 'claude')] }
}

function windowsCommand(claudeCode: string | undefined): { file: string; args: string[] } {
  const quoted = claudeCode === undefined ? '"$env:USERPROFILE\\.local\\bin\\claude.exe"' : `'${claudeCode.replace(/'/g, "''")}'`
  const lines = [`$c = ${quoted}`]
  if (claudeCode === undefined) {
    lines.push(`Write-Host '> ${WIN_INSTALL}'`, WIN_INSTALL, `if (-not (Test-Path $c)) { exit ${INSTALL_FAILED} }`, 'Write-Host')
  }
  lines.push(`Write-Host '> claude auth login'`, '& $c auth login', 'exit $LASTEXITCODE')
  return { file: 'powershell.exe', args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', lines.join('; ')] }
}
