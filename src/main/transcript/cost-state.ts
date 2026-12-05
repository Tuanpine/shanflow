// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface ModelUsageEntry {
  contextWindow?: number
  inputTokens?: number
  outputTokens?: number
  cacheReadInputTokens?: number
  cacheCreationInputTokens?: number
}

interface SpendTotals {
  costUsd: number
  tokens: number
}

interface CostState {
  type?: string
  sessionId?: string
  totalCostUSD?: number
  modelUsage?: Record<string, ModelUsageEntry>
}

const COST_STATE = '"type":"cost-state"'

export function totalTokensFromModelUsage(modelUsage: Record<string, ModelUsageEntry>): number {
  let sum = 0
  for (const m of Object.values(modelUsage))
    sum +=
      (m.inputTokens ?? 0) + (m.outputTokens ?? 0) + (m.cacheReadInputTokens ?? 0) + (m.cacheCreationInputTokens ?? 0)
  return sum
}

export function restoredSpend(transcript: string, agentSessionId: string): SpendTotals | undefined {
  for (let at = transcript.lastIndexOf(COST_STATE); at > 0; at = transcript.lastIndexOf(COST_STATE, at - 1)) {
    const state = costStateAt(transcript, at)
    if (state?.sessionId === agentSessionId)
      return { costUsd: state.totalCostUSD ?? 0, tokens: totalTokensFromModelUsage(state.modelUsage ?? {}) }
  }
  return undefined
}

function costStateAt(transcript: string, at: number): CostState | undefined {
  const end = transcript.indexOf('\n', at)
  const line = transcript.slice(transcript.lastIndexOf('\n', at) + 1, end < 0 ? undefined : end)
  try {
    const state = JSON.parse(line) as CostState
    return state.type === 'cost-state' ? state : undefined
  } catch {
    return undefined
  }
}
