// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type Range = readonly [number, number]

export interface Match {
  s: number
  r: Range[]
}

export function match(text: string, q: string): Match | null {
  const t = text.toLowerCase()
  const i = t.indexOf(q)
  if (i >= 0) return { s: (i === 0 ? 300 : /[\s/.\-_]/.test(t[i - 1]!) ? 200 : 100) - i, r: [[i, i + q.length]] }
  const r: [number, number][] = []
  let from = 0
  for (const ch of q) {
    if (ch === ' ') continue
    const j = t.indexOf(ch, from)
    if (j < 0) return null
    const last = r.at(-1)
    if (last && last[1] === j) last[1] = j + 1
    else r.push([j, j + 1])
    from = j + 1
  }
  return { s: 60 - r.length * 4, r }
}

export interface Searchable {
  label: string
  words?: readonly string[] | undefined
  also?: string | undefined
}

export interface Hit<R extends Searchable> {
  row: R
  s: number
  name?: Range[]
  word?: string
  wr?: Range[]
  ar?: Range[]
}

export function hit<R extends Searchable>(row: R, q: string): Hit<R> | null {
  const n = match(row.label, q)
  if (n) return { row, s: n.s + 40, name: n.r }
  for (const w of row.words ?? []) {
    const m = match(w, q)
    if (m && m.s >= 100) return { row, s: m.s, word: w, wr: m.r }
  }
  const a = row.also ? match(row.also, q) : null
  return a && a.s >= 100 ? { row, s: a.s - 50, ar: a.r } : null
}

export function fileHit<R extends Searchable & { path?: string | undefined }>(row: R, q: string): Hit<R> | null {
  if (!q.includes('/') || !row.path) {
    const n = row.label.toLowerCase().includes(q) ? match(row.label, q) : null
    return n && { row, s: n.s + 40, name: n.r }
  }
  const p = row.path.toLowerCase().indexOf(q)
  if (p < 0) return null
  const dir = row.also?.length ?? 0
  const at = dir ? dir + 1 : 0
  const end = p + q.length
  return { row, s: 250 - p, ar: p < dir ? [[p, Math.min(end, dir)]] : [], name: end > at ? [[Math.max(p, at) - at, end - at]] : [] }
}
