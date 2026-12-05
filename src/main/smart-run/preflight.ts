// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { accessSync, constants } from 'fs'
import { join } from 'path'

const BUILTINS = new Set([
  'cd',
  'echo',
  'exit',
  'export',
  'set',
  'source',
  '.',
  ':',
  'true',
  'false',
  'env',
  'wait',
  'test',
  '[',
  'if',
  'for',
  'while',
  'time'
])

export function leadingCommandWord(step: string): string | null {
  for (const token of step.trim().split(/\s+/)) {
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(token)) continue
    if (!/^[A-Za-z0-9_.+-]+$/.test(token) || BUILTINS.has(token)) return null
    return token
  }
  return null
}

export function resolvesOnPath(word: string, env: NodeJS.ProcessEnv): boolean {
  if (process.platform === 'win32') return true
  for (const dir of (env.PATH ?? '').split(':')) {
    if (!dir) continue
    try {
      accessSync(join(dir, word), constants.X_OK)
      return true
    } catch {
    }
  }
  return false
}

export function missingOnPath(step: string, env: NodeJS.ProcessEnv): string | null {
  const word = leadingCommandWord(step)
  return word && !resolvesOnPath(word, env) ? word : null
}
