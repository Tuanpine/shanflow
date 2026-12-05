// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore, reviewDockShown } from '../../store'
import { ReviewDockReader } from './ReviewDockReader'

export interface ReviewReaderVm {
  reader: React.JSX.Element
}

export function useReviewReader(): ReviewReaderVm | null {
  const shown = useStore(reviewDockShown)
  const activeId = useStore((s) => s.activeId)
  if (!shown) return null
  return { reader: <ReviewDockReader key={activeId} /> }
}
