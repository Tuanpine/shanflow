// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore, panelOpen } from '../../store'
import { useExpandStage, type ExpandStage } from '../dock/useExpandStage'
import { ReviewExpandReader } from './ReviewExpandReader'

export type { ExpandStage }

export interface ReviewExpand {
  stage: ExpandStage | null
  reader: React.JSX.Element | null
}

export function useReviewExpand(): ReviewExpand {
  const reviewFull = useStore((s) => s.reviewFull)
  const activeId = useStore((s) => s.activeId)
  const stage = useExpandStage(reviewFull, useStore(panelOpen))

  return {
    stage,
    reader: stage != null ? <ReviewExpandReader key={activeId} /> : null
  }
}
