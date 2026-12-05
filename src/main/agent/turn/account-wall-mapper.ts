// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { StartTurnParams } from '../types'

interface RateLimitInfoFrame {
  status: 'allowed' | 'allowed_warning' | 'rejected'
  resetsAt?: number
  rateLimitType?: string
  utilization?: number
  isUsingOverage?: boolean
  overageInUse?: boolean
}
interface RateLimitFrame {
  rate_limit_info?: RateLimitInfoFrame
}
interface AuthStatusFrame {
  isAuthenticating: boolean
  error?: string
}
interface NotificationFrame {
  key: string
  text: string
  priority: 'low' | 'medium' | 'high' | 'immediate'
  timeout_ms?: number
}

export class AccountWallMapper {
  private rejected = false

  public constructor(
    private readonly emit: StartTurnParams['emit'],
    private readonly sessionId: string
  ) {}

  public routeTopLevel(type: string, msg: unknown): boolean {
    if (type === 'rate_limit_event') {
      this.emitRateLimit((msg as RateLimitFrame).rate_limit_info)
      return true
    }
    if (type === 'auth_status') {
      this.emitAuthStatus(msg as AuthStatusFrame)
      return true
    }
    return false
  }

  public routeSystem(sub: string, msg: unknown, live: boolean): boolean {
    if (sub !== 'notification') return false
    if (live) this.emitNotification(msg as NotificationFrame)
    return true
  }

  public consumeRejected(): boolean {
    const rejected = this.rejected
    this.rejected = false
    return rejected
  }

  private emitRateLimit(info: RateLimitInfoFrame | undefined): void {
    if (!info) return
    this.rejected = info.status === 'rejected'
    if (info.status === 'allowed') {
      this.emit({ type: 'rate.limit', status: 'allowed' })
      return
    }
    this.emit({
      type: 'rate.limit',
      status: info.status,
      ...(info.utilization !== undefined ? { utilization: info.utilization } : {}),
      ...(info.resetsAt !== undefined ? { resetsAt: info.resetsAt } : {}),
      ...(info.rateLimitType !== undefined ? { limitType: info.rateLimitType } : {}),
      ...(info.isUsingOverage || info.overageInUse ? { overage: true } : {})
    })
  }

  private emitAuthStatus(m: AuthStatusFrame): void {
    this.emit({
      type: 'auth.status',
      authenticating: m.isAuthenticating,
      ...(m.error !== undefined ? { error: m.error } : {})
    })
  }

  private emitNotification(m: NotificationFrame): void {
    this.emit({
      type: 'app.notice',
      sessionId: this.sessionId,
      key: m.key,
      text: m.text,
      priority: m.priority,
      ...(m.timeout_ms !== undefined ? { timeoutMs: m.timeout_ms } : {})
    })
  }
}
