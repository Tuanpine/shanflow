// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ChangeKind } from './model'
import type { FindingTick } from './findings'
import { bandPath, spanY, type Span, type Tops } from './geometry'

export interface DrawChange {
  kind: ChangeKind
  out: boolean
}

export function drawSeam(
  svg: SVGSVGElement,
  changes: DrawChange[],
  l: { tops: Tops; spans: Span[]; scroll: number },
  r: { tops: Tops; spans: Span[]; scroll: number }
): void {
  const w = svg.clientWidth
  const h = svg.clientHeight
  let s = ''
  changes.forEach((c, i) => {
    const sl = l.spans[i]
    const sr = r.spans[i]
    if (!sl || !sr) return
    const [a0, a1] = spanY(l.tops, sl)
    const [b0, b1] = spanY(r.tops, sr)
    const y0 = a0 - l.scroll
    const y1 = a1 - l.scroll
    const z0 = b0 - r.scroll
    const z1 = b1 - r.scroll
    if (Math.max(y1, z1) < 0 || Math.min(y0, z0) > h) return
    const p = bandPath(w, [y0, y1], [z0, z1])
    const out = c.out ? ' left-out' : ''
    s += `<path class="f-${c.kind}${out}" d="${p.fill}"/><path class="e e-${c.kind}${out}" d="${p.edge}"/>`
  })
  svg.innerHTML = s
}

export function drawStrip(
  ov: HTMLElement,
  pane: HTMLElement,
  changes: DrawChange[],
  side: { tops: Tops; spans: Span[]; cur: number; ticks?: FindingTick[] | undefined }
): void {
  const cur = side.cur
  const H = ov.clientHeight
  const total = Math.max(side.tops[side.tops.length - 1]!, pane.clientHeight, 1)
  let s = ''
  if (pane.scrollHeight > pane.clientHeight + 1) {
    const top = (pane.scrollTop / pane.scrollHeight) * H
    const height = (pane.clientHeight / pane.scrollHeight) * H
    s += `<span class="th" style="top:${top}px;height:${height}px"></span>`
  }
  changes.forEach((c, i) => {
    const sp = side.spans[i]
    if (!sp) return
    const [y0, y1] = spanY(side.tops, sp)
    const cls = `${c.kind}${i === cur ? ' cur' : ''}${c.out ? ' left-out' : ''}${y1 === y0 ? ' z' : ''}`
    s += `<i class="${cls}" data-go="${i}" data-tip="Change ${i + 1}" style="top:${(y0 / total) * H}px;height:${((y1 - y0) / total) * H}px"></i>`
  })
  for (const t of side.ticks ?? []) {
    const y = ((side.tops[t.row] ?? 0) / total) * H
    s += `<b class="crc-tick${t.cur ? ' cur' : ''}" data-find="${t.id}" data-tip="Finding ${t.n}" style="top:${y}px"></b>`
  }
  ov.innerHTML = s
}
