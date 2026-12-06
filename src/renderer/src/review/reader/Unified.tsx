// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo, useRef } from 'react'
import { ReaderPane } from './ReaderPane'
import { rowKey, unifiedRows } from './rows'
import { spanY, type Tops } from './geometry'
import { drawStrip, type DrawChange } from './draw'
import { scrollPaneTo, stripClick, useFindingMarks, useFrame, type ViewProps } from './views'
import { useRowHeights } from './useRowHeights'
import type { RowCtx } from './PaneRow'

export function Unified({
  model,
  tok,
  wrap,
  cur,
  onCur,
  keep,
  isOut,
  openAt,
  onFold,
  marks,
  navRef,
  findings
}: ViewProps): React.JSX.Element {
  const p = useMemo(() => unifiedRows(model.segs, model.changes.length), [model])
  const { probe, lineH, foldH } = useRowHeights()
  const paneRef = useRef<HTMLDivElement>(null)
  const tops = useRef<Tops>(new Float64Array(1))
  const ov = useRef<HTMLDivElement>(null)
  const draws: DrawChange[] = useMemo(
    () => model.changes.map((c) => ({ kind: c.kind, out: isOut(c.index) })),
    [model, isOut]
  )
  const { hits, ticks, below } = useFindingMarks(p.rows, findings, (row) => navRef.current?.toRow(rowKey(0, row)))
  const draw = useFrame(() => {
    if (ov.current && paneRef.current)
      drawStrip(ov.current, paneRef.current, draws, { tops: tops.current, spans: p.spans, cur, ticks })
  })
  useEffect(draw, [draws, cur, ticks])
  useEffect(() => {
    const ro = new ResizeObserver(draw)
    if (paneRef.current) ro.observe(paneRef.current)
    return () => ro.disconnect()
  }, [draw])

  navRef.current = {
    toChange: (b) => {
      const s = p.spans[b]
      if (s && paneRef.current) scrollPaneTo(paneRef.current, spanY(tops.current, s)[0])
    },
    toRow: (key) => {
      const el = paneRef.current
      if (el) el.scrollTop = Math.max(0, (tops.current[key % 1e7] ?? 0) - el.clientHeight * 0.4)
    }
  }
  const ctx: RowCtx = useMemo(
    () => ({ side: 'u', tok, cur, isOut, onFold, onPick: onCur, keep, openAt }),
    [tok, cur, isOut, onFold, onCur, keep, openAt]
  )
  const go = (b: number): void => {
    onCur(b)
    navRef.current?.toChange(b)
  }
  return (
    <div className={`dbody uni${keep ? ' keeping' : ''}`}>
      {probe}
      <ReaderPane
        pane={0}
        rows={p.rows}
        ctx={ctx}
        marks={marks}
        hits={hits}
        below={below}
        wrap={wrap}
        lineH={lineH}
        foldH={foldH}
        scrollRef={paneRef}
        topsRef={tops}
        onScroll={draw}
        onLead={() => {}}
        onLayout={draw}
        className="pu"
      />
      <div
        className="ov r"
        ref={ov}
        aria-hidden
        onClick={(e) => stripClick(e, paneRef.current, { go, lead: () => {}, find: findings?.onPick })}
      />
    </div>
  )
}
