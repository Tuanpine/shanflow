// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UsageGuardrails } from '@shared/protocol'
import type { SessionRecord } from './context-stats'
import type { TurnScope } from './usage-buckets'

export function buildGuardrails(records: SessionRecord[], scope: TurnScope): UsageGuardrails {
  let autoCompactions = 0
  let tokensAvoided = 0
  for (const rec of records) {
    for (const c of rec.cycles) {
      if (c.trigger !== 'auto' || c.closedAt === null || c.closedAt < scope.cutoff) continue
      if (scope.model && c.model !== scope.model) continue
      autoCompactions++
      if (c.preTokens !== undefined && c.afterTokens !== undefined) tokensAvoided += Math.max(0, c.preTokens - c.afterTokens)
    }
  }
  return { autoCompactions, tokensAvoided }
}
