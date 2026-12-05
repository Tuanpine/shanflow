// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FileChange } from '@shared/protocol'

export function turnFiles(diffs: FileChange[]): FileChange[] {
  const byPath = new Map<string, FileChange>()
  for (const d of diffs) {
    const seen = byPath.get(d.path)
    byPath.set(
      d.path,
      seen
        ? {
            ...seen,
            changeType: d.changeType === 'D' ? 'D' : seen.changeType,
            additions: seen.additions + d.additions,
            deletions: seen.deletions + d.deletions
          }
        : d
    )
  }
  return [...byPath.values()].sort((a, b) => Number(!!a.outside) - Number(!!b.outside))
}
