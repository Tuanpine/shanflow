// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DiffLine } from '@shared/protocol'
import { toSplitRows, type SplitRow } from './splitRows'

function runStarts(isChange: boolean[]): number[] {
  const out: number[] = []
  for (let i = 0; i < isChange.length; i++) {
    if (isChange[i] && !isChange[i - 1]) out.push(i)
  }
  return out
}

export function hunkAnchors(
  rows: DiffLine[],
  layout: 'unified' | 'split',
  splitRows?: SplitRow[]
): number[] {
  if (layout === 'split') {
    return runStarts((splitRows ?? toSplitRows(rows)).map((r) => r.kind === 'change'))
  }
  return runStarts(rows.map((l) => l.type === 'add' || l.type === 'del'))
}
