// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { LineRange } from '../../fileviewer/fileFind'
import { PaneRow, TailRow, type RowCtx } from './PaneRow'
import { arithmeticTops, measuredTops, visibleRange, type Tops } from './geometry'
import { rowKey, type Row } from './rows'

const WINDOW_FROM = 150

export function ReaderPane({
  pane,
  rows,
  ctx,
  marks,
  wrap,
  lineH,
  foldH,
  scrollRef,
  topsRef,
  onScroll,
  onLead,
  onLayout,
  className
}: {
  pane: 0 | 1
  rows: Row[]
  ctx: RowCtx
  marks: Map<number, LineRange[]> | undefined
  wrap: boolean
  lineH: number
  foldH: number
  scrollRef: RefObject<HTMLDivElement | null>
  topsRef: { current: Tops }
  onScroll: () => void
  onLead: () => void
  onLayout: () => void
  className: string
}): React.JSX.Element {
  const linesRef = useRef<HTMLDivElement>(null)
  const windowed = !wrap && lineH > 0 && rows.length > WINDOW_FROM
  const arith = useMemo(
    () => (wrap || lineH <= 0 ? null : arithmeticTops(rows, lineH, foldH)),
    [rows, wrap, lineH, foldH]
  )
  if (arith) topsRef.current = arith
  const [range, setRange] = useState<[number, number]>([0, Math.min(rows.length, 120)])

  const recompute = (): void => {
    const el = scrollRef.current
    if (!el || !windowed || !arith) return
    const next = visibleRange(arith, el.scrollTop, el.clientHeight)
    setRange((prev) => (prev[0] === next[0] && prev[1] === next[1] ? prev : next))
  }
  useLayoutEffect(recompute, [windowed, arith])

  useLayoutEffect(() => {
    if (arith) {
      onLayout()
      return
    }
    const el = linesRef.current
    if (!el) return
    const measure = (): void => {
      topsRef.current = measuredTops(el, rows.length)
      onLayout()
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [arith, rows, ctx])

  const scroll = useEffectEvent((): void => {
    recompute()
    onScroll()
  })
  const lead = useEffectEvent(onLead)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.addEventListener('scroll', scroll, { passive: true })
    el.addEventListener('wheel', lead, { passive: true })
    el.addEventListener('pointerdown', lead, { passive: true })
    el.addEventListener('keydown', lead)
    return () => {
      el.removeEventListener('scroll', scroll)
      el.removeEventListener('wheel', lead)
      el.removeEventListener('pointerdown', lead)
      el.removeEventListener('keydown', lead)
    }
  }, [scrollRef])

  const [lo, hi] = windowed ? range : [0, rows.length]
  const padTop = windowed && arith ? arith[lo]! : 0
  const padBottom = windowed && arith ? arith[rows.length]! - arith[hi]! : 0
  return (
    <div className={`pane ${className}`} ref={scrollRef} tabIndex={-1}>
      <div className="lines" ref={linesRef}>
        {padTop > 0 && <div aria-hidden style={{ height: padTop }} />}
        {rows.slice(lo, hi).map((r, k) => (
          <PaneRow key={lo + k} r={r} ctx={ctx} marks={marks?.get(rowKey(pane, lo + k))} />
        ))}
        {padBottom > 0 && <div aria-hidden style={{ height: padBottom }} />}
        <TailRow side={ctx.side} />
      </div>
    </div>
  )
}
