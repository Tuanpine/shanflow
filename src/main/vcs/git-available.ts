// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFileSync } from 'child_process'
import { existsSync } from 'fs'
import { delimiter, join } from 'path'

const STUB = '/usr/bin/git'
const RECHECK_MS = 60_000

export const GIT_MISSING = "Git isn't installed on this Mac. Run xcode-select --install in Terminal to add it."

let known: { ok: boolean; at: number } | null = null

function gitOnPath(): string | null {
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    if (dir && existsSync(join(dir, 'git'))) return join(dir, 'git')
  }
  return null
}

function devToolsInstalled(): boolean {
  try {
    execFileSync('xcode-select', ['-p'], { stdio: 'ignore', timeout: 3000 })
    return true
  } catch {
    return false
  }
}

export function gitIsStub(): boolean {
  if (process.platform !== 'darwin') return false
  if (known && (known.ok || Date.now() - known.at < RECHECK_MS)) return !known.ok
  const ok = gitOnPath() !== STUB || devToolsInstalled()
  known = { ok, at: Date.now() }
  return !ok
}

export function assertGit(): void {
  if (gitIsStub()) throw Object.assign(new Error(GIT_MISSING), { code: 'ENOENT', stderr: GIT_MISSING })
}

export function resetGitCheck(): void {
  known = null
}
