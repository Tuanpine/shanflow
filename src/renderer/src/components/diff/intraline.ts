// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { diffArrays } from 'diff'
import type { DiffLine } from '@shared/protocol'
import type { LineRange } from '../../fileviewer/fileFind'

const MAX_EDITS = 400
const MAX_CHARS = 20_000
const REWRITE_RATIO = 0.65
const TOKEN = /[A-Za-z0-9_]+|[^A-Za-z0-9_]/g
const NL = '\n'

interface Token {
  text: string
  line: number
  start: number
}

export interface ChangeWords {
  del: (LineRange[] | undefined)[]
  add: (LineRange[] | undefined)[]
}

export function changeWords(del: string[], add: string[]): ChangeWords {
  const none: ChangeWords = { del: del.map(() => undefined), add: add.map(() => undefined) }
  if (!del.length || !add.length || size(del) > MAX_CHARS || size(add) > MAX_CHARS) return none
  const a = tokenize(del)
  const b = tokenize(add)
  const parts = diffArrays(
    a.map((t) => t.text),
    b.map((t) => t.text),
    { maxEditLength: MAX_EDITS }
  )
  if (!parts) return none
  const changedA = new Array<boolean>(a.length).fill(false)
  const changedB = new Array<boolean>(b.length).fill(false)
  let i = 0
  let j = 0
  for (const p of parts) {
    if (p.removed) changedA.fill(true, i, i + p.count)
    if (p.added) changedB.fill(true, j, j + p.count)
    if (!p.added) i += p.count
    if (!p.removed) j += p.count
  }
  return { del: perLine(del, a, changedA), add: perLine(add, b, changedB) }
}

export function intralineRanges(del: string, add: string): { del: LineRange[]; add: LineRange[] } | null {
  const w = changeWords([del], [add])
  if (!w.del[0] && !w.add[0]) return null
  return { del: w.del[0] ?? [], add: w.add[0] ?? [] }
}

export function wordMarks(rows: DiffLine[]): Map<number, LineRange[]> {
  const out = new Map<number, LineRange[]>()
  let dels: number[] = []
  let adds: number[] = []
  const flush = (): void => {
    const w = changeWords(
      dels.map((r) => rows[r]!.text),
      adds.map((r) => rows[r]!.text)
    )
    dels.forEach((r, k) => w.del[k] && out.set(r, w.del[k]))
    adds.forEach((r, k) => w.add[k] && out.set(r, w.add[k]))
    dels = []
    adds = []
  }
  rows.forEach((row, i) => {
    if (row.type === 'del') dels.push(i)
    else if (row.type === 'add') adds.push(i)
    else flush()
  })
  flush()
  return out
}

const size = (lines: string[]): number => lines.reduce((n, l) => n + l.length + 1, 0)

function tokenize(lines: string[]): Token[] {
  const out: Token[] = []
  lines.forEach((text, line) => {
    if (line) out.push({ text: NL, line: -1, start: 0 })
    for (const m of text.matchAll(TOKEN)) out.push({ text: m[0], line, start: m.index })
  })
  return out
}

function perLine(lines: string[], tokens: Token[], changed: boolean[]): (LineRange[] | undefined)[] {
  const out: LineRange[][] = lines.map(() => [])
  tokens.forEach((t, k) => {
    if (!changed[k] || t.line < 0) return
    const ranges = out[t.line]!
    const last = ranges[ranges.length - 1]
    if (last && changed[k - 1] && last.start + last.len === t.start) last.len += t.text.length
    else ranges.push({ start: t.start, len: t.text.length, cur: false })
  })
  return out.map((ranges, l) => {
    const total = nonWs(lines[l]!)
    const marked = ranges.reduce((n, r) => n + nonWs(lines[l]!.slice(r.start, r.start + r.len)), 0)
    return ranges.length && !(total > 0 && marked / total > REWRITE_RATIO) ? ranges : undefined
  })
}

const nonWs = (s: string): number => s.replace(/\s/g, '').length
