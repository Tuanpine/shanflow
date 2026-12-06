// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ServiceTier } from '@shared/pricing'
import type { AgentEngine, UsageCaps } from '@shared/protocol'

export interface TokenTurnRecord {
  at: number
  sessionId: string
  agentSessionId: string
  input: number
  cachedInput: number
  output: number
  model?: string | undefined
  contextTokens?: number | undefined
  serviceTier?: ServiceTier | undefined
}

export interface UsageTurnSource {
  readonly engine: AgentEngine
  readonly caps: UsageCaps
  turns(includeArchived: boolean): Promise<TokenTurnRecord[]>
}
