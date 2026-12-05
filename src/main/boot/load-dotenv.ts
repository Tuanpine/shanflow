// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, readFileSync } from 'fs'

export function loadDotenv(path: string, env: NodeJS.ProcessEnv = process.env): string[] {
  if (!existsSync(path)) return []

  const applied: string[] = []
  for (const raw of readFileSync(path, 'utf8').split('\n')) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    const eq = line.indexOf('=')
    if (eq <= 0) continue

    const key = line.slice(0, eq).trim()
    if (key in env) continue

    let value = line.slice(eq + 1).trim()
    const quote = value[0]
    if (value.length >= 2 && (quote === '"' || quote === "'") && value[value.length - 1] === quote) {
      value = value.slice(1, -1)
    }

    env[key] = value
    applied.push(key)
  }
  return applied
}
