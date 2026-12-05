// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Api } from '@shared/protocol'

export type {
  TimelinePoint,
  TimelinePointFile,
  TimelineGloss,
  TimelinePointDiff,
  TimelinePush
} from '@shared/protocol'

export type TmApi = Pick<
  Api,
  | 'enterTimeMachine'
  | 'leaveTimeMachine'
  | 'readTimelinePointDiff'
  | 'requestPointGloss'
  | 'onTimeline'
>
