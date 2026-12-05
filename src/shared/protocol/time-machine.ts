// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ChangeType, FileChange } from './changes'
import type { BaseEvent } from './domain'

export interface TimelinePoint {
  pointId: string
  sessionId: string
  checkpointUuid?: string | undefined
  sessionName: string
  at: number
  files: TimelinePointFile[]
  additions: number
  deletions: number
  promptPreview: string
  gloss: TimelineGloss
}

export interface TimelinePointFile {
  path: string
  fileName: string
  dir: string
  changeType: ChangeType
  additions: number
  deletions: number
  outside?: boolean
}

export type TimelineGloss =
  | { state: 'none' }
  | { state: 'pending' }
  | { state: 'ready'; text: string }
  | { state: 'failed' }

export interface TimelinePointDiff {
  pointId: string
  files: FileChange[]
}

export type TimelinePush =
  | { kind: 'snapshot'; sessionId: string; projectName: string; points: TimelinePoint[] }
  | { kind: 'append'; sessionId: string; point: TimelinePoint }
  | { kind: 'gloss'; sessionId: string; pointId: string; gloss: TimelineGloss }

export interface TimeMachineApi {
  enterTimeMachine(sessionId: string): Promise<void>
  leaveTimeMachine(sessionId: string): Promise<void>
  readTimelinePointDiff(sessionId: string, pointId: string): Promise<TimelinePointDiff>
  requestPointGloss(sessionId: string, pointId: string): Promise<{ accepted: boolean }>
  onTimeline(handler: (payload: TimelinePush) => void): () => void
}

export type TimelineEvent =
  | (BaseEvent & {
      type: 'changePoint.gloss'
      pointId: string
      checkpointUuid: string
      gloss: TimelineGloss
    })
