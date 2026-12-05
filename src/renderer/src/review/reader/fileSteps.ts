// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FileChange } from '@shared/protocol'
import type { FileStep } from './ReaderBar'
import type { FileNav } from './useReaderNav'

export function fileSteps(
  files: FileChange[],
  selected: FileChange | undefined,
  select: (f: FileChange) => void
): { step: FileStep; nav: FileNav } {
  const at = files.findIndex((f) => f.path === selected?.path)
  return {
    step: {
      at,
      count: files.length,
      step: (d) => {
        const to = files[at + d]
        if (to) select(to)
      }
    },
    nav: {
      prev: at > 0 ? files[at - 1]! : null,
      next: at >= 0 && at < files.length - 1 ? files[at + 1]! : null,
      select
    }
  }
}
