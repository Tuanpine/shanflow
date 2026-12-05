// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DiffLine } from '@shared/protocol'
import { fullFileDiff } from '../../components/diff/fullFileDiff'

export type ChangeKind = 'mod' | 'add' | 'del'

export interface Change {
  index: number
  kind: ChangeKind
  del: { o: number; text: string }[]
  add: { n: number; text: string }[]
  newAt: number
}

export type Seg =
  | { t: 'ctx'; o: number; n: number; text: string }
  | { t: 'chg'; c: Change }
  | { t: 'fold'; key: string; count: number; scope: string; expandable: boolean }

const HEAD = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/

export const kindOf = (del: number, add: number): ChangeKind => (del && add ? 'mod' : add ? 'add' : 'del')

export function segmentDiff(lines: DiffLine[]): { segs: Seg[]; scopes: Map<number, string>; changes: Change[] } {
  const segs: Seg[] = []
  const scopes = new Map<number, string>()
  const changes: Change[] = []
  let dels: { o: number; text: string }[] = []
  let adds: { n: number; text: string }[] = []
  let lastOld = 0
  let lastNew = 0
  const flush = (): void => {
    if (!dels.length && !adds.length) return
    const c: Change = {
      index: changes.length,
      kind: kindOf(dels.length, adds.length),
      del: dels,
      add: adds,
      newAt: adds[0]?.n ?? lastNew + 1
    }
    changes.push(c)
    segs.push({ t: 'chg', c })
    dels = []
    adds = []
  }
  for (const l of lines) {
    if (l.type === 'del') {
      lastOld = l.oldNo ?? lastOld + 1
      dels.push({ o: lastOld, text: l.text })
      continue
    }
    if (l.type === 'add') {
      lastNew = l.newNo ?? lastNew + 1
      adds.push({ n: lastNew, text: l.text })
      continue
    }
    flush()
    if (l.type === 'hunk') {
      const h = hunkHead(l.text)
      if (!h) continue
      scopes.set(h.newStart, h.scope)
      const gap = h.oldStart - lastOld - 1
      if (gap > 0) segs.push({ t: 'fold', key: `g${h.oldStart}`, count: gap, scope: h.scope, expandable: false })
      lastOld = h.oldStart - 1
      lastNew = h.newStart - 1
      continue
    }
    lastOld = l.oldNo ?? lastOld + 1
    lastNew = l.newNo ?? lastNew + 1
    segs.push({ t: 'ctx', o: lastOld, n: lastNew, text: l.text })
  }
  flush()
  return { segs, scopes, changes }
}

function hunkHead(text: string): { oldStart: number; newStart: number; scope: string } | null {
  const m = HEAD.exec(text)
  return m ? { oldStart: Number(m[1]), newStart: Number(m[3]), scope: (m[5] ?? '').trim() } : null
}

const K = 3
export const FOLD_STEP = 5

export const foldStep = (count: number): number => (count - FOLD_STEP < 4 ? count : FOLD_STEP)

export type Opened = ReadonlyMap<string, number>

export function foldSegs(
  segs: Seg[],
  scopes: Map<number, string>,
  o: { collapse: boolean; opened: Opened; query: string }
): Seg[] {
  const out: Seg[] = []
  const q = o.query.toLowerCase()
  let run: Extract<Seg, { t: 'ctx' }>[] = []
  let runStart = 0
  const flushRun = (isLast: boolean): void => {
    if (!run.length) return
    const L = run.length
    const head = runStart === 0 ? 0 : K
    const tail = isLast ? 0 : K
    const hidden = run.slice(head, L - tail)
    const key = `r${hidden[0]?.o ?? 0}`
    const hit = q !== '' && hidden.some((l) => l.text.toLowerCase().includes(q))
    const shown = o.opened.get(key) ?? 0
    const left = hidden.length - shown
    if (!o.collapse || left < 4 || hit) out.push(...run)
    else {
      const next = run[L - tail]?.n ?? -1
      const up = head === 0 && !isLast
      out.push(...run.slice(0, head + (up ? 0 : shown)))
      out.push({ t: 'fold', key, count: left, scope: scopes.get(next) ?? '', expandable: true })
      out.push(...run.slice(L - tail - (up ? shown : 0)))
    }
    run = []
  }
  segs.forEach((s, i) => {
    if (s.t === 'ctx') {
      if (!run.length) runStart = i
      run.push(s)
      return
    }
    flushRun(false)
    out.push(s)
  })
  flushRun(true)
  return out
}

export interface FileModel {
  segs: Seg[]
  changes: Change[]
  whole: boolean
}

export function buildModel(
  lines: DiffLine[],
  full: string | null,
  o: { collapse: boolean; opened: Opened; query: string }
): FileModel {
  const parsed = segmentDiff(lines)
  if (full == null) {
    return { segs: foldSegs(parsed.segs, parsed.scopes, o), changes: parsed.changes, whole: false }
  }
  const whole = segmentDiff(fullFileDiff(full, lines))
  return { segs: foldSegs(whole.segs, parsed.scopes, o), changes: whole.changes, whole: true }
}
