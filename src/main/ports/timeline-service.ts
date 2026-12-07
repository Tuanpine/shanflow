// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TimelineGloss, TimelinePoint } from '@shared/protocol'
import type { TimelinePointRecord, TimelinePointSummary } from '../store/timeline-store'

export interface TimelineService {
  append(projectId: string, record: TimelinePointRecord): void
  list(projectId: string): TimelinePointSummary[]
  find(projectId: string, pointId: string): TimelinePointRecord | undefined
  gloss(projectId: string, pointId: string): TimelineGloss
  setGloss(
    projectId: string,
    pointId: string,
    gloss: Extract<TimelineGloss, { state: 'ready' | 'failed' }>
  ): void
  toTimelinePoint(projectId: string, r: TimelinePointSummary, liveGloss?: TimelineGloss): TimelinePoint
  flushGlossWrites?(): void
  discard?(projectId: string): void
}
