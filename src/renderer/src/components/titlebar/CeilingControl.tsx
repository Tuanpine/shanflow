// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import { AUTO_COMPACT_BUFFER, AUTO_COMPACT_DEFAULT_AT, LARGE_CONTEXT_WINDOW } from '@shared/protocol'
import { useStore } from '../../store'
import { trace } from '../lib/trace'
import { CEILING_STOPS } from '../settings/ceiling'
import { fmtCount } from './context-readout'

const log = trace('app')
const LAST = CEILING_STOPS.length - 1

const nearestStop = (v: number): number =>
  CEILING_STOPS.reduce((best, n, i) => (Math.abs(n - v) < Math.abs(CEILING_STOPS[best]! - v) ? i : best), 0)

export function CeilingControl({
  sessionId,
  window,
  pct,
  at
}: {
  sessionId: string
  window: number
  pct: number
  at: number
}): React.JSX.Element {
  const override = useStore(
    (s) => s.sessions.find((x) => x.id === sessionId)?.options?.autoCompactCeiling ?? null
  )
  const projectCeiling = useStore((s) => {
    const pid = s.sessions.find((x) => x.id === sessionId)?.projectId
    return s.projects.find((p) => p.id === pid)?.settings?.autoCompactCeiling ?? null
  })
  const appCeiling = useStore((s) => s.autoCompactCeiling)
  const setSessionOption = useStore((s) => s.setSessionOption)
  const barRef = useRef<HTMLSpanElement>(null)
  const dragging = useRef(false)
  const [drag, setDrag] = useState(false)

  const big = window >= LARGE_CONTEXT_WINDOW
  const inherited = projectCeiling ?? (appCeiling || AUTO_COMPACT_DEFAULT_AT)
  const idx = nearestStop(override ?? inherited)
  const fireOf = (stop: number): number => Math.min(stop, window - AUTO_COMPACT_BUFFER)

  const pick = (i: number): void => {
    const v = CEILING_STOPS[Math.max(0, Math.min(LAST, i))]!
    const next = v === inherited ? null : v
    if (next === override) return
    log('auto-compact-ceiling', { sessionId, value: next })
    setSessionOption(sessionId, { autoCompactCeiling: next })
  }
  const fromX = (clientX: number): void => {
    const r = barRef.current!.getBoundingClientRect()
    if (r.width <= 0) return
    const t = ((clientX - r.left) / r.width) * window
    pick(CEILING_STOPS.reduce((b, s, i) => (Math.abs(fireOf(s) - t) < Math.abs(fireOf(CEILING_STOPS[b]!) - t) ? i : b), 0))
  }
  const endDrag = (): void => {
    dragging.current = false
    setDrag(false)
  }
  const KEY_STEP: Record<string, number> = {
    ArrowLeft: idx - 1,
    ArrowDown: idx - 1,
    ArrowRight: idx + 1,
    ArrowUp: idx + 1,
    Home: 0,
    End: LAST
  }

  return (
    <span
      ref={barRef}
      className={`ctxp-bar${big ? '' : ' fixed'}${drag ? ' drag' : ''}`}
      style={{ '--at': `${(100 * at) / window}%` } as React.CSSProperties}
      role="slider"
      tabIndex={big ? 0 : -1}
      aria-disabled={!big}
      aria-label="Auto-compact threshold for this session"
      aria-valuemin={CEILING_STOPS[0]}
      aria-valuemax={CEILING_STOPS[LAST]}
      aria-valuenow={CEILING_STOPS[idx]}
      aria-valuetext={fmtCount(at)}
      onPointerDown={(e) => {
        if (!big) return
        dragging.current = true
        setDrag(true)
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
        }
        fromX(e.clientX)
      }}
      onPointerMove={(e) => {
        if (dragging.current) fromX(e.clientX)
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={(e) => {
        const to = KEY_STEP[e.key]
        if (!big || to === undefined) return
        e.preventDefault()
        pick(to)
      }}
    >
      <i style={{ width: `${pct}%` }} />
      {big &&
        CEILING_STOPS.map((s) => (
          <span key={s} className="ctxp-stop" style={{ left: `${(100 * fireOf(s)) / window}%` }} />
        ))}
      <b className="ctxp-mark" />
    </span>
  )
}
