// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../../platform/logger'
import type { NotificationMethod } from './methods'
import type { ThreadItem } from './protocol/v2/ThreadItem'

const log = logger('codex/wire')

const NOTIFICATION_METHODS = [
  'error', 'warning', 'guardianWarning', 'deprecationNotice', 'configWarning',
  'thread/started', 'thread/status/changed', 'thread/readState/changed', 'thread/archived', 'thread/deleted',
  'thread/unarchived', 'thread/closed', 'thread/reverted', 'thread/name/updated', 'thread/section/changed',
  'thread/attachment/updated', 'thread/goal/updated', 'thread/goal/cleared', 'thread/prediction/updated',
  'thread/queue/changed', 'thread/project/updated', 'thread/environment/connected', 'thread/environment/disconnected',
  'thread/settings/updated', 'thread/tokenUsage/updated', 'thread/compacted', 'project/changed', 'skills/changed',
  'turn/started', 'turn/completed', 'turn/diff/updated', 'turn/plan/updated', 'turn/moderationMetadata',
  'hook/started', 'hook/completed',
  'item/started', 'item/completed', 'item/agentMessage/delta', 'item/plan/delta', 'item/autoApprovalReview/started',
  'item/autoApprovalReview/completed', 'autoApprovalReview/strictReviewRequired', 'item/commandExecution/outputDelta',
  'item/commandExecution/terminalInteraction', 'item/fileChange/outputDelta', 'item/fileChange/patchUpdated',
  'item/mcpToolCall/progress', 'item/reasoning/summaryTextDelta', 'item/reasoning/summaryPartAdded',
  'item/reasoning/textDelta', 'rawResponseItem/completed', 'rawResponse/completed',
  'command/exec/outputDelta', 'process/outputDelta', 'process/exited', 'serverRequest/resolved',
  'mcpServer/oauthLogin/completed', 'mcpServer/startupStatus/updated', 'mcpServer/event/stream/notification',
  'account/updated', 'account/gatewayOAuth/changed', 'account/rateLimits/updated', 'account/login/completed',
  'app/list/updated', 'remoteControl/status/changed', 'externalAgentConfig/import/progress',
  'externalAgentConfig/import/completed', 'fs/changed', 'fuzzyFileSearch/sessionUpdated', 'fuzzyFileSearch/sessionCompleted',
  'model/rerouted', 'model/verification', 'model/safetyBuffering/updated', 'modelProvider/authRecoveryStarted',
  'modelProvider/authRecoveryCompleted',
  'thread/realtime/started', 'thread/realtime/itemAdded', 'thread/realtime/item/started',
  'thread/realtime/item/transcript/delta', 'thread/realtime/item/completed', 'thread/realtime/transcript/delta',
  'thread/realtime/transcript/done', 'thread/realtime/outputAudio/delta', 'thread/realtime/sdp', 'thread/realtime/error',
  'thread/realtime/closed', 'windows/worldWritableWarning', 'windowsSandbox/setupCompleted'
] as const satisfies readonly NotificationMethod[]

const ITEM_TYPES = [
  'userMessage', 'hookPrompt', 'agentMessage', 'plan', 'reasoning', 'commandExecution', 'fileChange', 'mcpToolCall',
  'dynamicToolCall', 'functionCallOutput', 'collabAgentToolCall', 'subAgentActivity', 'webSearch', 'imageView',
  'imageGeneration', 'sleep', 'enteredReviewMode', 'exitedReviewMode', 'contextCompaction'
] as const satisfies readonly ThreadItem['type'][]

type Complete<All, L extends readonly unknown[]> = [Exclude<All, L[number]>] extends [never] ? unknown : { missing: Exclude<All, L[number]> }

const everyOf =
  <All extends string>() =>
  <const L extends readonly All[]>(list: L & Complete<All, L>): ReadonlySet<string> =>
    new Set(list)

const knownNotifications = everyOf<NotificationMethod>()(NOTIFICATION_METHODS)
const knownItems = everyOf<ThreadItem['type']>()(ITEM_TYPES)
const reported = new Set<string>()

export const isKnownNotification = (method: string): method is NotificationMethod => knownNotifications.has(method)

export const isKnownItem = (item: ThreadItem): boolean => knownItems.has(item.type)

export function dropUnknown(kind: string, value: unknown): void {
  const key = `${kind}\u0000${String(value)}`
  if (reported.has(key)) return
  reported.add(key)
  log.warn(`dropped ${kind} ${JSON.stringify(value)}: unknown to the pinned bindings (a newer Codex build)`)
}
