// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { useReviewState } from './useReviewState'
import { ReviewBody } from './ReviewBody'
import { ReviewReaderHead, useFileHead } from './ReviewReaderHead'
import { TmReaderPane } from './TmReaderPane'
import { HistoryReaderPane, useHistoryOn } from './HistoryReaderPane'
import { usePlaceChanges } from './usePlaceChanges'

export function ReviewDockReader({ placement = 'dock' }: { placement?: 'dock' | 'float' }): React.JSX.Element {
  const rx = useReviewState()
  const hideChanges = useStore((s) => s.hideChanges)
  const history = useHistoryOn()
  const onPlacement = usePlaceChanges(rx.tmOn || history ? null : (rx.selected?.path ?? null))
  const close = (): void => (rx.tmOn ? rx.back() : hideChanges())
  const head = useFileHead(rx)
  return (
    <div className="review-view review-dock" tabIndex={-1}>
      <ReviewReaderHead
        host="dock"
        title={head.title}
        fileActs={head.fileActs}
        placement={placement}
        onPlacement={onPlacement}
        onBack={rx.back}
        onClose={close}
        closeTitle={rx.tmOn ? 'Close point' : 'Close Changes'}
      />
      {history ? (
        <HistoryReaderPane maximized={false} />
      ) : rx.tmOn ? (
        <TmReaderPane maximized={false} />
      ) : (
        <ReviewBody rx={rx} dock maximized={false} openRef={head.openRef} />
      )}
    </div>
  )
}
