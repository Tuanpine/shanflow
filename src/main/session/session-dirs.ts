// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { statSync } from 'fs'
import { homedir } from 'os'
import { isAbsolute, join, resolve } from 'path'

export function resolveDirInput(input: string): string | null {
  const t = input.trim()
  const p = /^~(?=$|[\\/])/.test(t) ? join(homedir(), t.slice(1)) : t
  if (!isAbsolute(p)) return null
  try {
    return statSync(p).isDirectory() ? resolve(p) : null
  } catch {
    return null
  }
}

export function withDir(dirs: string[] | undefined, dir: string): string[] {
  return [...new Set([...(dirs ?? []), dir])]
}

export function withoutDir(dirs: string[] | undefined, dir: string): string[] {
  return (dirs ?? []).filter((d) => d !== dir)
}
