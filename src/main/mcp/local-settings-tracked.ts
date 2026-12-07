// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile } from 'child_process'
import { lstatSync } from 'fs'
import { dirname, join, relative } from 'path'
import { gitIsStub } from '../vcs/git-available'

const GIT_TIMEOUT_MS = 2_000

function isSymlinkOrUnreadable(path: string): boolean {
  try {
    return lstatSync(path).isSymbolicLink()
  } catch (e) {
    return (e as NodeJS.ErrnoException).code !== 'ENOENT'
  }
}

function exists(path: string): boolean {
  try {
    lstatSync(path)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException).code !== 'ENOENT'
  }
}

export function isLocalSettingsTracked(projectPath: string, file: string): Promise<boolean> {
  const claudeDir = dirname(file)
  if (isSymlinkOrUnreadable(claudeDir) || isSymlinkOrUnreadable(file) || exists(join(claudeDir, '.git'))) {
    return Promise.resolve(true)
  }
  if (gitIsStub()) return Promise.resolve(false)
  const pathspec = `:(icase)${relative(projectPath, file).split('\\').join('/')}`
  return new Promise((resolve) => {
    execFile(
      'git',
      ['-C', projectPath, 'ls-files', '--error-unmatch', '--', pathspec],
      {
        timeout: GIT_TIMEOUT_MS,
        windowsHide: true,
        env: { ...process.env, GIT_LITERAL_PATHSPECS: '', LC_ALL: 'C' }
      },
      (err) => {
        if (!err) return resolve(true)
        const code = (err as { code?: string | number | null }).code
        if (code === 'ENOENT') return resolve(false)
        resolve(code !== 1)
      }
    )
  })
}
