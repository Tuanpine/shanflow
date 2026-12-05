// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { PLAN_RESET_GRACE_MS } from '../warm/warm-park-timing'
import { logger } from '../../platform/logger'

const plog = logger('idle-auto-compact')

export type PlanLimitStatus = 'allowed' | 'allowed_warning' | 'rejected'

export class PlanLimitGate {
  private until: number | undefined

  public note(status: PlanLimitStatus, resetsAt?: number): void {
    this.until = status === 'rejected' && resetsAt !== undefined ? epochMs(resetsAt) : undefined
  }

  public hold(sessionId: string, expiresAt: number, retry: () => void): ReturnType<typeof setTimeout> | 'skip' | undefined {
    const until = this.until
    if (until === undefined || Date.now() >= until) return undefined
    const id = sessionId.slice(0, 8)
    const goAt = until + PLAN_RESET_GRACE_MS
    if (goAt > expiresAt - PLAN_RESET_GRACE_MS) {
      plog.debug(`[${id}] FR-54 SKIP (plan limit resets after the cache expires)`)
      return 'skip'
    }
    const t = setTimeout(retry, goAt - Date.now())
    t.unref?.()
    plog.debug(`[${id}] FR-54 held for the plan-limit reset — retries in ${Math.round((goAt - Date.now()) / 60_000)}m`)
    return t
  }
}

function epochMs(at: number): number {
  return at < 1e12 ? at * 1000 : at
}
