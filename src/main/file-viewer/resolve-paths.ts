// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, resolve } from 'node:path'
import { isSharePath } from '@shared/share-path'
import { canonicalPath } from '../allowed-root'

const MAX_TOKENS = 64

const expandHome = (token: string): string =>
  token === '~' || token.startsWith('~/') ? resolve(homedir(), token.slice(2)) : token

export function pathKind(path: string): 'file' | 'dir' | null {
  if (!isAbsolute(path)) return null
  try {
    const st = statSync(path)
    return st.isFile() ? 'file' : st.isDirectory() ? 'dir' : null
  } catch {
    return null
  }
}

export function resolveProjectPaths(tokens: string[], projectRoot: string | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  for (const token of tokens.slice(0, MAX_TOKENS)) {
    const t = expandHome(token)
    const abs = isAbsolute(t) ? t : projectRoot ? resolve(projectRoot, t) : null
    if (!abs || isSharePath(t)) continue
    try {
      if (!existsSync(abs) || !statSync(abs).isFile()) continue
    } catch {
      continue
    }
    out[token] = canonicalPath(abs)
  }
  return out
}
