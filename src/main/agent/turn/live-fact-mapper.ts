// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { StartTurnParams } from '../types'

interface ApiRetryFrame {
  attempt: number
  max_retries: number
  retry_delay_ms: number
}
interface ThinkingTokensFrame {
  estimated_tokens: number
}
interface StatusFrame {
  status?: string | null
}
interface ToolProgressFrame {
  tool_use_id: string
  elapsed_time_seconds: number
  parent_tool_use_id?: string | null
}
interface ToolUseSummaryFrame {
  summary: string
  preceding_tool_use_ids: string[]
}

const LIVE_FACT_SUBTYPES = new Set(['api_retry', 'control_request_progress', 'thinking_tokens'])

export class LiveFactMapper {
  public constructor(
    private readonly emit: StartTurnParams['emit'],
    private readonly sessionId: string,
    private readonly currentTurnId: () => string,
    private readonly thinkingId: () => string | undefined
  ) {}

  public routeSystem(sub: string, msg: unknown, live: boolean): boolean {
    if (!LIVE_FACT_SUBTYPES.has(sub)) return false
    if (!live) return true
    if (sub === 'api_retry') this.emitApiRetry(msg as ApiRetryFrame)
    else if (sub === 'thinking_tokens') this.emitThinkingTokens(msg as ThinkingTokensFrame)
    return true
  }

  public onStatus(msg: unknown, live: boolean): void {
    if (live && (msg as StatusFrame).status === 'requesting')
      this.emit({ type: 'api.requesting', sessionId: this.sessionId })
  }

  public routeTopLevel(type: string, msg: unknown, live: boolean): boolean {
    if (type === 'tool_progress') {
      if (live) this.emitActionProgress(msg as ToolProgressFrame)
      return true
    }
    if (type === 'tool_use_summary') {
      if (live) this.emitActionSummary(msg as ToolUseSummaryFrame)
      return true
    }
    return false
  }

  private emitActionProgress(m: ToolProgressFrame): void {
    this.emit({
      type: 'action.progress',
      sessionId: this.sessionId,
      actionId: m.tool_use_id,
      elapsedS: m.elapsed_time_seconds,
      ...(m.parent_tool_use_id ? { parentId: m.parent_tool_use_id } : {})
    })
  }

  private emitActionSummary(m: ToolUseSummaryFrame): void {
    this.emit({
      type: 'action.summary',
      sessionId: this.sessionId,
      summary: m.summary,
      actionIds: m.preceding_tool_use_ids
    })
  }

  private emitApiRetry(m: ApiRetryFrame): void {
    this.emit({
      type: 'api.retry',
      sessionId: this.sessionId,
      attempt: m.attempt,
      maxRetries: m.max_retries,
      delayMs: m.retry_delay_ms
    })
  }

  private emitThinkingTokens(m: ThinkingTokensFrame): void {
    const itemId = this.thinkingId()
    this.emit({
      type: 'thinking.tokens',
      sessionId: this.sessionId,
      turnId: this.currentTurnId(),
      tokens: m.estimated_tokens,
      ...(itemId ? { itemId } : {})
    })
  }
}
