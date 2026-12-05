// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionAutoDenial } from '@shared/protocol'
import { logger } from '../platform/logger'
import { isRecord } from './approval-facts'
import type { ServerNotification } from './server/protocol/ServerNotification'

const log = logger('codex/auto-review')

const KIND_LABELS = new Map<unknown, string>([
  ['command', 'Command'],
  ['execve', 'Command'],
  ['writeStdin', 'Input'],
  ['applyPatch', 'File edit'],
  ['networkAccess', 'Network'],
  ['mcpToolCall', 'MCP tool'],
  ['requestPermissions', 'Permissions']
])

const APPROVABLE_RISK = new Set<unknown>(['low', 'medium', 'high'])

interface ReviewParams {
  readonly reviewId: string
  readonly threadId?: unknown
  readonly review: Record<string, unknown>
  readonly action: Record<string, unknown>
}

const isReviewParams = (params: unknown): params is ReviewParams =>
  isRecord(params) && isRecord(params.review) && isRecord(params.action) && typeof params.reviewId === 'string'

export function approvableDenial(params: unknown): boolean {
  if (!isReviewParams(params)) return false
  const { review, action } = params
  return review.status === 'denied' && APPROVABLE_RISK.has(review.riskLevel) && action.type === 'command'
}

function messageOf(status: unknown, riskLevel: unknown): string | undefined {
  if (status === 'timedOut') return 'Codex’s review timed out, so this didn’t run'
  if (status !== 'denied') return undefined
  return typeof riskLevel === 'string' ? `Codex’s reviewer blocked this (risk: ${riskLevel})` : 'Codex’s review failed, so this was blocked'
}

function threadFacts(params: ReviewParams, rootThreadId: string | undefined): Pick<PermissionAutoDenial, 'agentId' | 'approvable'> {
  const threadId = typeof params.threadId === 'string' ? params.threadId : undefined
  if (rootThreadId === undefined || threadId === undefined) return {}
  if (threadId !== rootThreadId) return { agentId: threadId }
  return approvableDenial(params) ? { approvable: true } : {}
}

export function autoReviewDenial(n: ServerNotification, rootThreadId: string | undefined): PermissionAutoDenial | undefined {
  if (n.method !== 'item/autoApprovalReview/completed') return undefined
  const params: unknown = n.params
  if (!isReviewParams(params)) {
    log.info('auto-review completed with an unknown shape: no row')
    return undefined
  }
  const { review, action } = params
  const message = messageOf(review.status, review.riskLevel)
  const toolName = KIND_LABELS.get(action.type)
  if (message === undefined || toolName === undefined) {
    const status = String(review.status)
    if (status === 'approved') log.debug(`auto-review ${params.reviewId} approved`)
    else log.info(`auto-review ${params.reviewId} ${status} (${String(action.type)}): no row`)
    return undefined
  }
  return {
    toolName,
    toolUseId: params.reviewId,
    reasonType: 'auto_review',
    reason: typeof review.rationale === 'string' ? review.rationale : '',
    message,
    ...threadFacts(params, rootThreadId)
  }
}
