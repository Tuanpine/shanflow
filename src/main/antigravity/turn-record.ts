// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CompactInitiator, ModelId, TurnFailure } from '@shared/protocol'
import type { ServiceTier } from '@shared/pricing'

export type TurnRecordEnd = 'completed' | 'interrupted' | 'failed' | 'planLimit'

export interface RecordedCompaction {
  stepItemId: string
  summary: string
  initiator: CompactInitiator
  preTokens?: number | undefined
  postTokens?: number | undefined
}

export interface AgyTurnRecord {
  turnId: string
  anchor: string
  kind: 'turn' | 'compact'
  at: number
  sessionId: string
  end: TurnRecordEnd
  durationMs: number
  model: ModelId
  serviceTier: ServiceTier
  tokens: number
  spend: { input: number; cachedInput: number; output: number }
  contextTokens?: number | undefined
  contextWindow?: number | undefined
  failure?: TurnFailure | undefined
  compaction?: RecordedCompaction | undefined
}
