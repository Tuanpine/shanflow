// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { NotificationMethod } from './methods'

const REALTIME_NOTIFICATIONS = [
  'thread/realtime/started',
  'thread/realtime/itemAdded',
  'thread/realtime/item/started',
  'thread/realtime/item/transcript/delta',
  'thread/realtime/item/completed',
  'thread/realtime/transcript/delta',
  'thread/realtime/transcript/done',
  'thread/realtime/outputAudio/delta',
  'thread/realtime/sdp',
  'thread/realtime/error',
  'thread/realtime/closed'
] as const satisfies readonly NotificationMethod[]

export const OPT_OUT_NOTIFICATIONS: readonly string[] = [
  ...REALTIME_NOTIFICATIONS,
  'remoteControl/status/changed',
  'fs/changed',
  'skills/changed',
  'externalAgentConfig/import/progress',
  'fuzzyFileSearch/sessionUpdated',
  'fuzzyFileSearch/sessionCompleted',
  'process/outputDelta',
  'process/exited',
  'command/exec/outputDelta',
  'thread/queue/changed',
  'thread/goal/updated',
  'thread/goal/cleared',
  'project/changed',
  'thread/project/updated',
  'item/fileChange/outputDelta',
  'item/reasoning/textDelta',
  'thread/prediction/updated',
  'thread/readState/changed',
  'thread/section/changed'
] satisfies readonly NotificationMethod[]
