// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'path'
import { shellName, type UserShell } from '../../platform/user-shell'
import bashScript from './shanflow.bash?raw'
import powershellScript from './shanflow.ps1?raw'
import zshenv from './zshenv.zsh?raw'
import zprofile from './zprofile.zsh?raw'
import zshrc from './zshrc.zsh?raw'

export interface ShellLaunch extends UserShell {
  env: NodeJS.ProcessEnv
}

export type IntegratedShell = 'zsh' | 'bash' | 'powershell'

export const INTEGRATION_ENV = 'SHANFLOW_SHELL_INTEGRATION'
const ZSH_DIR = 'zsh'
const BASH_FILE = 'shanflow.bash'

export const SCRIPT_FILES: ReadonlyArray<{ path: string; text: string }> = [
  { path: BASH_FILE, text: bashScript },
  { path: join(ZSH_DIR, '.zshenv'), text: zshenv },
  { path: join(ZSH_DIR, '.zprofile'), text: zprofile },
  { path: join(ZSH_DIR, '.zshrc'), text: zshrc }
]

export function integratedShell(file: string): IntegratedShell | undefined {
  const name = shellName(file)
  if (name === 'zsh' || name === 'bash') return name
  return name === 'powershell' || name === 'pwsh' ? 'powershell' : undefined
}

export const encodePowerShell = (script: string): string => Buffer.from(script, 'utf16le').toString('base64')

export function integratedLaunch(plain: ShellLaunch, dir: string): ShellLaunch {
  const env = { ...plain.env, [INTEGRATION_ENV]: '1' }
  switch (integratedShell(plain.file)) {
    case 'zsh':
      return { ...plain, env: { ...env, ZDOTDIR: join(dir, ZSH_DIR), ...userZdotdir(plain.env) } }
    case 'bash':
      return {
        ...plain,
        args: ['--init-file', join(dir, BASH_FILE)],
        env: plain.args.includes('-l') ? { ...env, SHANFLOW_SHELL_LOGIN: '1' } : env
      }
    case 'powershell':
      return { ...plain, args: [...plain.args, '-NoExit', '-EncodedCommand', encodePowerShell(powershellScript)], env }
    case undefined:
      return plain
  }
}

const userZdotdir = (env: NodeJS.ProcessEnv): NodeJS.ProcessEnv =>
  env.ZDOTDIR === undefined ? {} : { SHANFLOW_USER_ZDOTDIR: env.ZDOTDIR }
