// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { basename, extname, join } from 'node:path'

export function uniqueDownloadPath(dir: string, suggested: string, taken: (path: string) => boolean): string {
  const name = basename(suggested) || 'download'
  const ext = extname(name)
  const stem = name.slice(0, name.length - ext.length)
  let path = join(dir, name)
  for (let n = 1; taken(path); n++) path = join(dir, `${stem} (${n})${ext}`)
  return path
}
