// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DirEntry } from '@shared/protocol'

export interface TreeFilterResult {
  dirs: ReadonlySet<string>
  files: ReadonlySet<string>
  any: boolean
}

export function filterFromPaths(paths: readonly string[]): TreeFilterResult {
  const dirs = new Set<string>()
  const files = new Set<string>()
  for (const p of paths) {
    files.add(p)
    const segs = p.split('/')
    segs.pop()
    let acc = ''
    for (const seg of segs) {
      acc = acc ? `${acc}/${seg}` : seg
      dirs.add(acc)
    }
  }
  return { dirs, files, any: files.size > 0 }
}

export function flatFiles(
  children: Record<string, DirEntry[]>,
  filter: TreeFilterResult | null
): DirEntry[] {
  const out: DirEntry[] = []
  const walk = (dirPath: string): void => {
    for (const e of children[dirPath] ?? []) {
      if (e.kind === 'file') {
        if (!filter || filter.files.has(e.path)) out.push(e)
      } else {
        walk(e.path)
      }
    }
  }
  walk('')
  return out
}
