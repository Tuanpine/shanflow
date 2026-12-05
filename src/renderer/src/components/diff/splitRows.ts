// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DiffLine } from '@shared/protocol'

export interface SplitCell {
  no?: number | undefined
  text: string
}

export interface SplitRow {
  kind: 'hunk' | 'ctx' | 'change'
  text?: string
  left?: SplitCell | null
  right?: SplitCell | null
}

export function toSplitRows(lines: DiffLine[]): SplitRow[] {
  const rows: SplitRow[] = []
  let dels: DiffLine[] = []
  let adds: DiffLine[] = []

  const flush = (): void => {
    const n = Math.max(dels.length, adds.length)
    for (let i = 0; i < n; i++) {
      const d = dels[i]
      const a = adds[i]
      rows.push({
        kind: 'change',
        left: d ? { no: d.oldNo, text: d.text } : null,
        right: a ? { no: a.newNo, text: a.text } : null
      })
    }
    dels = []
    adds = []
  }

  for (const l of lines) {
    if (l.type === 'del') {
      dels.push(l)
      continue
    }
    if (l.type === 'add') {
      adds.push(l)
      continue
    }
    flush()
    if (l.type === 'hunk') rows.push({ kind: 'hunk', text: l.text })
    else rows.push({ kind: 'ctx', left: { no: l.oldNo, text: l.text }, right: { no: l.newNo, text: l.text } })
  }
  flush()
  return rows
}
