// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo, useRef, type RefObject } from 'react'
import { bodyTokens, DiffText } from './diffTokens'
import { useVirtualRows } from '../lib/useRowWindow'
import { useHighlightReady } from '../../fileviewer/highlight'

export function RawView({
  text,
  lang = 'plain',
  scrollRef
}: {
  text: string
  lang?: string
  scrollRef?: RefObject<HTMLElement | null> | undefined
}) {
  const highlightReady = useHighlightReady()
  const lines = useMemo(() => bodyTokens(text, lang), [text, lang, highlightReady])
  const probeRef = useRef<HTMLDivElement>(null)
  const { first, end, padTop, padBottom, windowing } = useVirtualRows({
    scrollRef,
    probeRef,
    rowCount: lines.length
  })
  const lo = windowing ? first : 0
  const hi = windowing ? end : lines.length

  return (
    <div className="diff raw">
      {windowing && (
        <div ref={probeRef} className="ln" aria-hidden style={PROBE}>
          <div className="gut">0</div>
          <div className="txt"> </div>
        </div>
      )}
      {windowing && padTop > 0 && <div aria-hidden style={{ height: padTop }} />}
      {lines.slice(lo, hi).map((tokens, k) => {
        const i = lo + k
        return (
          <div className="ln" key={i}>
            <div className="gut">{i + 1}</div>
            <div className="txt">
              <DiffText tokens={tokens} />
            </div>
          </div>
        )
      })}
      {windowing && padBottom > 0 && <div aria-hidden style={{ height: padBottom }} />}
    </div>
  )
}

const PROBE = { position: 'absolute', visibility: 'hidden', pointerEvents: 'none' } as const
