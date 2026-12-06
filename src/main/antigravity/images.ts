// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { mediaDir } from './ledger'

const safe = (itemId: string): string => itemId.replace(/[^a-zA-Z0-9_-]/g, '_')

export function mediaCopier(saveDir: () => string, cid: () => string): (path: string, itemId: string) => string {
  return (path, itemId) => {
    const dir = mediaDir(saveDir(), cid())
    if (dirname(path) === dir) return path
    const copy = join(dir, `gen-${safe(itemId)}${extname(path) || '.png'}`)
    if (existsSync(copy)) return copy
    try {
      mkdirSync(dir, { recursive: true })
      copyFileSync(path, copy)
      return copy
    } catch {
      return path
    }
  }
}
