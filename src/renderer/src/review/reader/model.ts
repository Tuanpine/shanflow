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

export interface FoldOpts {
  collapse: boolean
  opened: Opened
  query: string
  reveal?: readonly [number, number] | undefined
}

type Ctx = Extract<Seg, { t: 'ctx' }>

const stretch = (lines: Ctx[], scope: string): Seg[] =>
  lines.length < 4 ? lines : [{ t: 'fold', key: `r${lines[0]!.o}`, count: lines.length, scope, expandable: true }]

function revealRun(run: Ctx[], [head, end]: [number, number], o: FoldOpts, scope: string): Seg[] | null {
  if (!o.reveal) return null
  const [a, b] = o.reveal
  const hidden = run.slice(head, end)
  const i0 = hidden.findIndex((l) => l.n >= a && l.n <= b)
  if (i0 < 0) return null
  const i1 = hidden.findLastIndex((l) => l.n >= a && l.n <= b)
  const from = head + Math.max(0, i0 - K)
  const to = head + Math.min(hidden.length - 1, i1 + K)
  const before = run.slice(head, from)
  const after = run.slice(to + 1, end)
  if ([before[0], after[0]].some((l) => l && o.opened.has(`r${l.o}`))) return run
  return [...run.slice(0, head), ...stretch(before, ''), ...run.slice(from, to + 1), ...stretch(after, scope), ...run.slice(end)]
}

function folded(run: Ctx[], [head, end]: [number, number], shown: number, fold: Seg): Seg[] {
  const up = head === 0 && end < run.length
  return [...run.slice(0, head + (up ? 0 : shown)), fold, ...run.slice(end - (up ? shown : 0))]
}

export function foldSegs(segs: Seg[], scopes: Map<number, string>, o: FoldOpts): Seg[] {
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
    const scope = scopes.get(run[L - tail]?.n ?? -1) ?? ''
    const span: [number, number] = [head, L - tail]
    const revealed = !o.collapse || left < 4 || hit ? run : revealRun(run, span, o, scope)
    out.push(...(revealed ?? folded(run, span, shown, { t: 'fold', key, count: left, scope, expandable: true })))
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
  digits: number
}

function lastLineDigits(segs: Seg[]): number {
  let max = 1
  for (const s of segs) {
    if (s.t === 'ctx') max = Math.max(max, s.o, s.n)
    else if (s.t === 'chg') max = Math.max(max, s.c.del.at(-1)?.o ?? 0, s.c.add.at(-1)?.n ?? 0)
  }
  return String(max).length
}

export function buildModel(lines: DiffLine[], full: string | null, o: FoldOpts): FileModel {
  const parsed = segmentDiff(lines)
  if (full == null) {
    const segs = foldSegs(parsed.segs, parsed.scopes, o)
    return { segs, changes: parsed.changes, whole: false, digits: lastLineDigits(parsed.segs) }
  }
  const whole = segmentDiff(fullFileDiff(full, lines))
  const segs = foldSegs(whole.segs, parsed.scopes, o)
  return { segs, changes: whole.changes, whole: true, digits: lastLineDigits(whole.segs) }
}
