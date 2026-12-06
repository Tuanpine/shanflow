// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CodeReviewStatus } from '@shared/protocol'
import type { Change } from './model'
import type { Row } from './rows'

export interface ReaderFinding {
  id: string
  n: number
  line: number
  endLine?: number | undefined
  status: CodeReviewStatus
  title: string
}

export interface FindingTick {
  row: number
  id: string
  n: number
  cur: boolean
}

export const isRuled = (f: ReaderFinding): boolean => f.status === 'open' || f.status === 'skipped' || f.status === 'fixing'

export function findingRows(rows: Row[], line: number, endLine?: number): [number, number] | null {
  const end = Math.max(line, endLine ?? line)
  let first = -1
  let last = -1
  rows.forEach((r, i) => {
    if (r.k !== 'line' || r.n == null || r.n < line || r.n > end) return
    if (first < 0) first = i
    last = i
  })
  return first < 0 ? null : [first, last]
}

export function slotAnchor(rows: Row[], line: number): number {
  let at = 0
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!
    const n = r.k === 'line' ? r.n : undefined
    if (n != null && n > line) break
    if (r.k === 'fold' || n != null) at = i
  }
  return at
}

export const findingRow = (rows: Row[], f: ReaderFinding): number =>
  findingRows(rows, f.line, f.endLine)?.[1] ?? slotAnchor(rows, f.line)

export function hitClasses(rows: Row[], findings: readonly ReaderFinding[], curId: string | undefined): Map<number, string> {
  const out = new Map<number, string>()
  for (const f of findings.filter(isRuled)) {
    const span = findingRows(rows, f.line, f.endLine)
    if (!span) continue
    const cls = `crc-hit${f.id === curId ? ' crc-cur' : ''}${f.status === 'fixing' ? ' crc-fixing' : ''}`
    for (let i = span[0]; i <= span[1]; i++) if (!out.get(i)?.includes('crc-cur')) out.set(i, cls)
  }
  return out
}

export const tickRows = (rows: Row[], findings: readonly ReaderFinding[], curId: string | undefined): FindingTick[] =>
  findings.filter(isRuled).map((f) => ({
    row: findingRows(rows, f.line, f.endLine)?.[0] ?? slotAnchor(rows, f.line),
    id: f.id,
    n: f.n,
    cur: f.id === curId
  }))

export function changeAt(changes: readonly Change[], line: number): number {
  const at = changes.findLastIndex((c) => c.newAt <= line)
  return Math.max(0, at)
}

export function slotRows(rows: Row[], findings: readonly ReaderFinding[]): Map<number, ReaderFinding[]> {
  const out = new Map<number, ReaderFinding[]>()
  for (const f of findings) {
    const at = findingRow(rows, f)
    out.set(at, [...(out.get(at) ?? []), f])
  }
  return out
}
