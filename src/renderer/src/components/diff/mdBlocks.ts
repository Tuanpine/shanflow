// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DiffLine } from '@shared/protocol'

export type MdBlock =
  | { kind: 'hunk'; text: string }
  | { kind: 'ctx'; text: string; indent: number }
  | { kind: 'chg'; old: string; new: string; indent: number }

const FENCE = /^\s*(```|~~~)/
const STARTS_BLOCK = /^\s*([-*+]|\d+[.)])\s|^\s*#{1,6}\s/
const HEADING = /^\s*#{1,6}\s/
const indentOf = (s: string): number => s.length - s.trimStart().length

function block(lines: DiffLine[]): MdBlock {
  const indent = Math.min(...lines.filter((l) => l.text.trim()).map((l) => indentOf(l.text)))
  const text = (keep: (l: DiffLine) => boolean): string =>
    lines.filter(keep).map((l) => l.text.slice(Math.min(indent, indentOf(l.text)))).join('\n')
  if (lines.every((l) => l.type === 'ctx')) return { kind: 'ctx', text: text(() => true), indent }
  return { kind: 'chg', old: text((l) => l.type !== 'add'), new: text((l) => l.type !== 'del'), indent }
}

export function mdBlocks(rows: DiffLine[]): MdBlock[] {
  const out: MdBlock[] = []
  let cur: DiffLine[] = []
  let fenced = false
  const flush = (): void => {
    if (cur.some((l) => l.text.trim())) out.push(block(cur))
    cur = []
  }
  for (const l of rows) {
    if (l.type === 'hunk') {
      flush()
      out.push({ kind: 'hunk', text: l.text })
      continue
    }
    const inRun = l.type !== 'ctx' && cur.length > 0 && cur[cur.length - 1]!.type !== 'ctx'
    if (!fenced && !inRun && (!l.text.trim() || STARTS_BLOCK.test(l.text))) flush()
    if (FENCE.test(l.text)) fenced = !fenced
    cur.push(l)
    if (!fenced && l.type === 'ctx' && HEADING.test(l.text)) flush()
  }
  flush()
  return out
}
