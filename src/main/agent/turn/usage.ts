// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../../platform/logger'

const ulog = logger('agent/turn')

export interface AssistantUsage {
  input_tokens?: number
  output_tokens?: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
}

export class TurnUsage {
  apiCalls = 0
  sumCacheRead = 0
  sumCacheCreate = 0
  sumInput = 0
  sumOutput = 0
  cacheReadTokens = 0
  inputTokens = 0
  cacheCreationTokens = 0
  private readonly counted = new Set<string>()

  public constructor(private readonly sessionId: string) {}

  public coldPrefixWrite(): number {
    return this.cacheCreationTokens > this.cacheReadTokens ? this.cacheCreationTokens : 0
  }

  public newGeneration(): void {
    this.cacheReadTokens = 0
    this.inputTokens = 0
    this.cacheCreationTokens = 0
    this.counted.clear()
  }

  public recordCall(au: AssistantUsage, isSubagent: boolean, messageId?: string): boolean {
    if (messageId !== undefined) {
      if (this.counted.has(messageId)) return false
      this.counted.add(messageId)
    }
    this.apiCalls += 1
    const r = au.cache_read_input_tokens ?? 0
    const c = au.cache_creation_input_tokens ?? 0
    const i = au.input_tokens ?? 0
    const o = au.output_tokens ?? 0
    this.sumCacheRead += r
    this.sumCacheCreate += c
    this.sumInput += i
    this.sumOutput += o
    ulog.info(
      `[${this.sessionId.slice(0, 8)}] api_call #${this.apiCalls}${isSubagent ? ' (subagent)' : ''} cache_read=${r} cache_write=${c} input=${i} output=${o}${c > r ? ' COLD-MISS' : ''}`
    )
    if (!isSubagent && !this.inputTokens && !this.cacheReadTokens && !this.cacheCreationTokens) {
      this.inputTokens = i
      this.cacheReadTokens = r
      this.cacheCreationTokens = c
    }
    return true
  }

  summary(modelUsage: Record<string, unknown>, totalCostUsd: number | undefined): void {
    ulog.info(
      `[${this.sessionId.slice(0, 8)}] TURN SUMMARY: api_calls=${this.apiCalls} ` +
        `Σcache_read=${this.sumCacheRead} Σcache_write=${this.sumCacheCreate} Σinput=${this.sumInput} Σoutput=${this.sumOutput} ` +
        `cost_usd=${totalCostUsd ?? '?'} ` +
        `modelUsage=${JSON.stringify(modelUsage)}`
    )
  }
}
