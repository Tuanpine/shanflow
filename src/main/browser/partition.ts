// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createHash } from 'node:crypto'

export function partitionFor(projectPath: string, keep: boolean): string {
  const name = 'browser-' + createHash('sha256').update(projectPath).digest('hex').slice(0, 16)
  return keep ? 'persist:' + name : name
}
