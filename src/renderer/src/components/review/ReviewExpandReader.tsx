// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { useReviewState } from './useReviewState'
import { ReviewBody } from './ReviewBody'
import { ReviewReaderHead, useFileHead } from './ReviewReaderHead'
import { TmReaderPane } from './TmReaderPane'
import { HistoryReaderPane, useHistoryOn } from './HistoryReaderPane'
import { useCloseChanges, usePlaceChanges } from './usePlaceChanges'

export function ReviewExpandReader(): React.JSX.Element {
  const rx = useReviewState()
  const setReviewReadingPath = useStore((s) => s.setReviewReadingPath)

  const selPath = rx.unlisted ? null : (rx.selected?.path ?? null)
  useEffect(() => {
    setReviewReadingPath(selPath)
    return () => setReviewReadingPath(null)
  }, [selPath, setReviewReadingPath])

  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => rootRef.current?.focus({ preventScroll: true }), [])

  const history = useHistoryOn()
  const onPlacement = usePlaceChanges(rx.tmOn || history ? null : selPath)
  const close = useCloseChanges()
  const [maximized, setMaximized] = useState(false)
  useEffect(() => setMaximized(false), [selPath, rx.tmOn, history])
  const head = useFileHead(rx)
  return (
    <div className="review-view review-x" ref={rootRef} tabIndex={-1}>
      <ReviewReaderHead
        host="full"
        title={head.title}
        fileActs={head.fileActs}
        maximized={maximized}
        onToggleMaximize={() => setMaximized((m) => !m)}
        placement="full"
        onPlacement={onPlacement}
        onClose={close}
        closeTitle="Close Changes"
      />
      {history ? (
        <HistoryReaderPane maximized={maximized} />
      ) : rx.tmOn ? (
        <TmReaderPane maximized={maximized} />
      ) : (
        <ReviewBody rx={rx} dock maximized={maximized} boxBelow={false} openRef={head.openRef} />
      )}
    </div>
  )
}
