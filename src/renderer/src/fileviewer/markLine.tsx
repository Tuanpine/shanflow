// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { Line } from './highlight'
import type { LineRange } from './fileFind'

export function markLine(tokens: Line, ranges: LineRange[], base = 'fm'): ReactNode[] {
  const out: ReactNode[] = []
  let offset = 0
  let key = 0
  for (const tok of tokens) {
    const tokStart = offset
    const tokEnd = offset + tok.text.length
    const cuts = new Set<number>([tokStart, tokEnd])
    for (const r of ranges) {
      const s = r.start
      const e = r.start + r.len
      if (s > tokStart && s < tokEnd) cuts.add(s)
      if (e > tokStart && e < tokEnd) cuts.add(e)
    }
    const points = [...cuts].sort((a, b) => a - b)
    for (let k = 0; k < points.length - 1; k++) {
      const a = points[k]!
      const b = points[k + 1]!
      const text = tok.text.slice(a - tokStart, b - tokStart)
      if (!text) continue
      const hit = ranges.find((r) => r.start <= a && a < r.start + r.len)
      const inner = tok.cls ? <span className={tok.cls}>{text}</span> : <span>{text}</span>
      out.push(
        hit ? (
          <mark key={key++} className={hit.cur ? `${base} cur` : base}>
            {inner}
          </mark>
        ) : (
          <span key={key++}>{inner}</span>
        )
      )
    }
    offset = tokEnd
  }
  return out
}
