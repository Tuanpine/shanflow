// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback } from 'react'
import { ReviewBody } from '../components/review/ReviewBody'
import { useReviewWindowState } from './useReviewWindowState'

export function ReviewApp(): React.JSX.Element {
  const rx = useReviewWindowState()
  const rootRef = useCallback((el: HTMLDivElement | null) => el?.focus({ preventScroll: true }), [])
  if (rx.activeId == null)
    return (
      <div className="review-shell review-window">
        <main className="review-body">
          <p className="review-empty">Loading changes…</p>
        </main>
      </div>
    )
  return (
    <div className="review-shell review-window">
      <div className="review-view" ref={rootRef} tabIndex={-1}>
        <ReviewBody rx={rx} />
      </div>
    </div>
  )
}
