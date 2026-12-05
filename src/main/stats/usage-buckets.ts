// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UsageDayBucket, UsageHourBucket, UsageModelRollup, UsageTimeBucket } from '@shared/protocol'
import type { SessionRecord } from './context-stats'
import { localHour, type LocalHourCache } from './local-time'
import type { TokenTurn } from './transcript-facts'
import { CostTally } from './usage-cost'

export interface TurnScope {
  cutoff: number
  model: string | null
}

export function inScope(t: TokenTurn, scope: TurnScope): boolean {
  return t.at >= scope.cutoff && (!scope.model || t.model === scope.model)
}

class TimeTally {
  private tokens = 0
  private inputTokens = 0
  private cacheRead = 0
  private readonly cost = new CostTally()

  public add(t: TokenTurn): void {
    this.tokens += t.tokens
    this.inputTokens += t.inputTotal
    this.cacheRead += t.cacheRead
    this.cost.add(t)
  }

  public bucket(): UsageTimeBucket {
    return { tokens: this.tokens, inputTokens: this.inputTokens, cacheReadInputTokens: this.cacheRead, cost: this.cost.split() }
  }
}

function tallyBy<K>(records: SessionRecord[], scope: TurnScope, keyOf: (at: number) => K): Map<K, TimeTally> {
  const tallies = new Map<K, TimeTally>()
  for (const rec of records) {
    for (const t of rec.tokenTurns) {
      if (!inScope(t, scope)) continue
      const key = keyOf(t.at)
      const tally = tallies.get(key) ?? new TimeTally()
      tally.add(t)
      tallies.set(key, tally)
    }
  }
  return tallies
}

export function buildByDay(records: SessionRecord[], scope: TurnScope, cache: LocalHourCache): UsageDayBucket[] {
  return [...tallyBy(records, scope, (at) => localHour(cache, at).day)]
    .map(([day, tally]) => ({ day, ...tally.bucket() }))
    .sort((a, b) => a.day.localeCompare(b.day))
}

export function buildByHour(records: SessionRecord[], scope: TurnScope, cache: LocalHourCache): UsageHourBucket[] {
  return [...tallyBy(records, scope, (at) => localHour(cache, at).hour)]
    .map(([hour, tally]) => ({ hour, ...tally.bucket() }))
    .sort((a, b) => a.hour - b.hour)
}

export function buildByModel(records: SessionRecord[], scope: TurnScope): UsageModelRollup[] {
  const byKey = new Map<string, UsageModelRollup>()
  for (const rec of records) {
    const touched = new Set<UsageModelRollup>()
    for (const t of rec.tokenTurns) {
      if (!inScope(t, scope)) continue
      const label = t.model ?? 'Unknown'
      const key = `${rec.engine}\u0000${label}`
      const m = byKey.get(key) ?? {
        engine: rec.engine, model: label, tokens: 0, inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, sessions: 0
      }
      m.tokens += t.tokens
      m.inputTokens += t.inputTotal
      m.outputTokens += t.tokens - t.inputTotal
      m.cacheReadInputTokens += t.cacheRead
      byKey.set(key, m)
      touched.add(m)
    }
    for (const m of touched) m.sessions++
  }
  return [...byKey.values()].sort((a, b) => b.tokens - a.tokens)
}
