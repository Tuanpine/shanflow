// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session, UsageType, UsageTypeRollup } from '@shared/protocol'
import type { SessionRecord } from './context-stats'
import type { FramedAs } from './transcript-facts'
import { inScope, type TurnScope } from './usage-buckets'

type TypedSession = Pick<Session, 'parentId' | 'readOnly' | 'scheduledRun'>

export function sessionType(session: TypedSession | undefined, framedAs?: FramedAs): UsageType {
  if (session?.parentId || session?.readOnly === 'review') return 'nested'
  if (session?.scheduledRun) return 'scheduled'
  return framedAs ?? 'main'
}

export function buildByType(records: SessionRecord[], scope: TurnScope): UsageTypeRollup[] {
  const byType = new Map<UsageType, UsageTypeRollup>()
  for (const rec of records) {
    const turns = rec.tokenTurns.filter((t) => inScope(t, scope))
    if (turns.length === 0) continue
    const row = byType.get(rec.type) ?? { type: rec.type, tokens: 0, inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, sessions: 0 }
    for (const t of turns) {
      row.tokens += t.tokens
      row.inputTokens += t.inputTotal
      row.outputTokens += t.tokens - t.inputTotal
      row.cacheReadInputTokens += t.cacheRead
    }
    row.sessions++
    byType.set(rec.type, row)
  }
  return [...byType.values()].sort((a, b) => b.tokens - a.tokens)
}
