// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { basename } from 'path'

export interface UserShell {
  file: string
  args: string[]
}

export function userShell(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env
): UserShell {
  if (platform === 'win32') return { file: 'powershell.exe', args: ['-NoLogo'] }
  const file = env.SHELL || (platform === 'darwin' ? '/bin/zsh' : '/bin/bash')
  return { file, args: platform === 'darwin' ? ['-l'] : [] }
}

export function shellName(file: string): string {
  return basename(file).replace(/\.exe$/i, '').toLowerCase()
}

export function terminalEnv(
  base: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = process.platform
): NodeJS.ProcessEnv {
  return {
    ...base,
    TERM: 'xterm-256color',
    COLORTERM: 'truecolor',
    ...(platform !== 'win32' && !base.LANG && !base.LC_ALL ? { LANG: 'en_US.UTF-8' } : {})
  }
}
