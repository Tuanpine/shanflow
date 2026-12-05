// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AutoDenialApproval } from '@shared/protocol'
import { logger } from '../platform/logger'
import { isRecord } from './approval-facts'
import { approvableDenial } from './auto-review'
import type { DeniedActionLedger, ServerAccess } from './m3-seams'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { JsonValue } from './server/protocol/serde_json/JsonValue'
import type { ItemGuardianApprovalReviewCompletedNotification } from './server/protocol/v2/ItemGuardianApprovalReviewCompletedNotification'
import type { CodexServerHandle } from './server/supervisor'

const log = logger('codex/denied-actions')

const MAX_DENIALS = 64

const CORE_SOURCE = new Map<unknown, string>([
  ['shell', 'shell'],
  ['unifiedExec', 'unified_exec']
])

interface Denial {
  readonly threadId: string
  readonly generation: number
  readonly event: JsonValue
}

export function assessmentEvent(p: ItemGuardianApprovalReviewCompletedNotification): JsonValue | undefined {
  const { action, review } = p
  if (action.type !== 'command') return undefined
  const source = CORE_SOURCE.get(action.source)
  if (source === undefined) return undefined
  return {
    id: p.reviewId,
    target_item_id: p.targetItemId,
    turn_id: p.turnId,
    started_at_ms: p.startedAtMs,
    completed_at_ms: p.completedAtMs,
    status: review.status,
    risk_level: review.riskLevel,
    user_authorization: review.userAuthorization,
    rationale: review.rationale,
    decision_source: p.decisionSource,
    action: { type: 'command', source, command: action.command, cwd: action.cwd }
  }
}

export class DeniedActions implements DeniedActionLedger {
  private readonly denials = new Map<string, Denial>()

  public constructor(private readonly access: ServerAccess) {}

  public observe(n: ServerNotification, generation: number): void {
    if (n.method !== 'item/autoApprovalReview/completed' || !approvableDenial(n.params)) return
    const event = assessmentEvent(n.params)
    if (event === undefined) return
    this.denials.delete(n.params.reviewId)
    this.denials.set(n.params.reviewId, { threadId: n.params.threadId, generation, event })
    for (const reviewId of this.denials.keys()) {
      if (this.denials.size <= MAX_DENIALS) break
      this.denials.delete(reviewId)
    }
  }

  public serverExited(generation: number): void {
    for (const [reviewId, denial] of this.denials) {
      if (denial.generation <= generation) this.denials.delete(reviewId)
    }
  }

  public async approve(reviewId: string, rootThreadId: string): Promise<AutoDenialApproval> {
    const denial = this.denials.get(reviewId)
    if (denial === undefined || denial.threadId !== rootThreadId) {
      log.info(`approve ${reviewId}: no approvable denial of this session's thread`)
      return 'unavailable'
    }
    this.denials.delete(reviewId)
    const handle = this.access.current()
    if (handle?.generation !== denial.generation) {
      log.info(`approve ${reviewId}: the server that denied it is gone`)
      return 'unavailable'
    }
    return this.send(handle, reviewId, denial)
  }

  private async send(handle: CodexServerHandle, reviewId: string, denial: Denial): Promise<AutoDenialApproval> {
    try {
      const reply: unknown = await handle.rpc.request('thread/approveGuardianDeniedAction', { threadId: denial.threadId, event: denial.event })
      if (isRecord(reply) && Object.keys(reply).length === 0) return 'recorded'
      log.warn(`approve ${reviewId}: unexpected reply ${JSON.stringify(reply)}`)
    } catch (err) {
      log.warn(`approve ${reviewId}: ${err instanceof Error ? err.message : String(err)}`)
    }
    return 'unavailable'
  }
}
