// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Dot, FactGap, Facts } from '../../lib/FactDot'
import { PresenceMark } from './PresenceGlyph'
import type { HeldStatement } from './band-derive'

export type BandState = 'awaiting' | 'working' | 'thinking' | 'result' | 'bgwait'

const NBSP = ' '

function HeldRing() {
  return (
    <svg className="held-ring sp" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.7} aria-hidden="true">
      <circle cx="8" cy="8" r="5" />
    </svg>
  )
}

export function Band({
  state,
  word,
  meta,
  quiet,
  extras,
  held
}: {
  state: BandState
  word: ReactNode
  held?: HeldStatement | undefined
  meta?: string | undefined
  quiet?: boolean | undefined
  extras?: ReactNode
}) {
  const { row, why } = useHeldFit(held?.why)
  return (
    <div className={`workband status-line state-${state}`} role="status">
      <div className="wb-narr" />
      <div className="wb-status" ref={row}>
        {quiet ? null : state === 'awaiting' ? (
          <HeldRing />
        ) : (
          <PresenceMark moving={state === 'working' || state === 'thinking'} />
        )}
        {meta && <Meters meta={meta} />}
        {word !== null && (
          <span className="wb-held">
            <LineDot />
            <span className="hw wb-word">{word}</span>
          </span>
        )}
        {held && (
          <span className="wb-held">
            <LineDot />
            <span className="hw">{held.what}</span>
            <span className="hr" ref={why}>
              {NBSP}— {held.why}
            </span>
          </span>
        )}
        {extras}
      </div>
    </div>
  )
}

export const LineDot = () => (
  <span className="wb-sep num">
    <Dot />
    <FactGap space={NBSP} />
  </span>
)

const Meters = ({ meta }: { meta: string }) => (
  <span className="wb-meta num">
    <Facts text={meta} />
  </span>
)

function useHeldFit(why: string | undefined) {
  const row = useRef<HTMLDivElement>(null)
  const whyRef = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const line = row.current!
    const hr = whyRef.current
    line.classList.remove('tight')
    if (!hr) return
    const fit = (): void => {
      line.classList.remove('tight')
      if (hr.scrollWidth - hr.clientWidth > 1) line.classList.add('tight')
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(line)
    ro.observe(hr)
    return () => ro.disconnect()
  }, [why])
  return { row, why: whyRef }
}
