// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { TimelinePoint } from './contract'
import { splitGloss } from './timelineScope'

export function PointSummary({
  point,
  open,
  fresh,
  onSummarize
}: {
  point: TimelinePoint
  open: boolean
  fresh: boolean
  onSummarize: (pointId: string) => void
}): React.JSX.Element | null {
  const gloss = point.gloss
  if (gloss.state === 'ready') {
    const { title, summary } = splitGloss(gloss.text)
    const cls = open && fresh ? ' is-new' : ''
    return (
      <>
        <div className={`gloss${cls}`}>{title}</div>
        {open && summary != null && <p className={`tp-body${cls}`}>{summary}</p>}
      </>
    )
  }
  if (!open) return null
  const ask = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onSummarize(point.pointId)
  }
  return (
    <div className="tp-sumrow">
      {gloss.state === 'pending' ? (
        <button type="button" className="tp-sum" disabled>
          Summarizing…
        </button>
      ) : gloss.state === 'failed' ? (
        <>
          <span>Couldn’t summarize</span>
          <button type="button" className="tp-sum" onClick={ask}>
            Try again
          </button>
        </>
      ) : (
        <button type="button" className="tp-sum" onClick={ask}>
          <svg viewBox="0 0 16 16" strokeWidth={1.4} strokeLinecap="round" aria-hidden>
            <path d="M3 4.5h10M3 8h8M3 11.5h5" />
          </svg>
          Summarize
        </button>
      )}
    </div>
  )
}

export function useJustSummarized(point: TimelinePoint | undefined): boolean {
  const [watched, setWatched] = useState<string | null>(null)
  const id = point?.pointId ?? null
  if (point?.gloss.state === 'pending' && watched !== id) setWatched(id)
  else if (watched !== null && watched !== id) setWatched(null)
  return point?.gloss.state === 'ready' && watched === id
}
