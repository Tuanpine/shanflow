// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { LineRange } from '../../fileviewer/fileFind'
import { changeWords, type ChangeWords } from '../../components/diff/intraline'
import type { Change, Seg } from './model'

export type Band = 'mod' | 'add' | 'del'

export type Row =
  | { k: 'line'; o?: number; n?: number; text: string; band?: Band; sign?: '+' | '−'; b?: number; top?: boolean; emph?: LineRange[] | undefined }
  | { k: 'nil'; b: number; band: Band }
  | { k: 'fold'; key: string; count: number; scope: string; expandable: boolean }

export interface PaneRows {
  rows: Row[]
  spans: [number, number][]
}

const fold = (s: Extract<Seg, { t: 'fold' }>): Row => ({
  k: 'fold',
  key: s.key,
  count: s.count,
  scope: s.scope,
  expandable: s.expandable
})

const words = (c: Change): ChangeWords | undefined =>
  c.kind === 'mod' ? changeWords(c.del.map((d) => d.text), c.add.map((a) => a.text)) : undefined

export function splitRows(segs: Seg[], changes: number): { l: PaneRows; r: PaneRows } {
  const l: PaneRows = { rows: [], spans: new Array(changes) }
  const r: PaneRows = { rows: [], spans: new Array(changes) }
  for (const s of segs) {
    if (s.t === 'ctx') {
      l.rows.push({ k: 'line', o: s.o, text: s.text })
      r.rows.push({ k: 'line', n: s.n, text: s.text })
    } else if (s.t === 'fold') {
      l.rows.push(fold(s))
      r.rows.push(fold(s))
    } else {
      const c = s.c
      const w = words(c)
      side(l, c, () => c.del.map((d, i): Row => ({ k: 'line', o: d.o, text: d.text, band: c.kind, b: c.index, emph: w?.del[i] })))
      side(r, c, () => c.add.map((a, j): Row => ({ k: 'line', n: a.n, text: a.text, band: c.kind, b: c.index, emph: w?.add[j] })))
    }
  }
  return { l, r }
}

function side(p: PaneRows, c: Change, make: () => Row[]): void {
  const lines = make()
  const start = p.rows.length
  if (!lines.length) p.rows.push({ k: 'nil', b: c.index, band: c.kind })
  else {
    lines[0] = { ...(lines[0] as Extract<Row, { k: 'line' }>), top: true }
    p.rows.push(...lines)
  }
  p.spans[c.index] = [start, p.rows.length - 1]
}

export function unifiedRows(segs: Seg[], changes: number): PaneRows {
  const p: PaneRows = { rows: [], spans: new Array(changes) }
  for (const s of segs) {
    if (s.t === 'ctx') p.rows.push({ k: 'line', o: s.o, n: s.n, text: s.text })
    else if (s.t === 'fold') p.rows.push(fold(s))
    else {
      const c = s.c
      const w = words(c)
      const start = p.rows.length
      c.del.forEach((d, i) =>
        p.rows.push({ k: 'line', o: d.o, text: d.text, band: 'del', sign: '−', b: c.index, emph: w?.del[i] })
      )
      c.add.forEach((a, j) =>
        p.rows.push({ k: 'line', n: a.n, text: a.text, band: 'add', sign: '+', b: c.index, emph: w?.add[j] })
      )
      p.rows[start] = { ...(p.rows[start] as Extract<Row, { k: 'line' }>), top: true }
      p.spans[c.index] = [start, p.rows.length - 1]
    }
  }
  return p
}

export interface SearchLine {
  row: number
  text: string
}

export const rowKey = (pane: 0 | 1, row: number): number => pane * 1e7 + row

export function searchLines(panes: PaneRows[]): SearchLine[] {
  const out: SearchLine[] = []
  const [first, second] = panes
  if (second) {
    second.rows.forEach((r, i) => {
      if (r.k === 'line') out.push({ row: rowKey(1, i), text: r.text })
    })
    first!.rows.forEach((r, i) => {
      if (r.k === 'line' && r.b != null) out.push({ row: rowKey(0, i), text: r.text })
    })
    return out.sort((a, b) => order(panes, a.row) - order(panes, b.row))
  }
  first!.rows.forEach((r, i) => {
    if (r.k === 'line') out.push({ row: rowKey(0, i), text: r.text })
  })
  return out
}

function order(panes: PaneRows[], key: number): number {
  const pane = Math.floor(key / 1e7)
  const row = key % 1e7
  if (pane === 1) return row * 2 + 1
  const r = panes[0]!.rows[row]
  const b = r?.k === 'line' ? r.b : undefined
  const span = b != null ? panes[1]!.spans[b] : undefined
  return span ? span[0] * 2 : row * 2
}
