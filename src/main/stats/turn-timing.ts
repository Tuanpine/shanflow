// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface TurnMarks {
  send: number
  spawn: number
  init?: number | undefined
  first?: number | undefined
  done?: number
}

export interface TurnTags {
  sessionId: string
  resume: boolean
  model: string
  cacheReadTokens?: number
  inputTokens?: number
  cacheCreationTokens?: number
  outputTokens?: number | undefined
}

export interface TurnTiming {
  startupMs: number | null
  modelTtftMs: number | null
  totalTtftMs: number | null
  turnTotalMs: number | null
}

const diff = (a?: number, b?: number): number | null =>
  a != null && b != null ? a - b : null

export function deriveTurnTiming(m: TurnMarks): TurnTiming {
  return {
    startupMs: diff(m.init, m.spawn),
    modelTtftMs: diff(m.first, m.init),
    totalTtftMs: diff(m.first, m.send),
    turnTotalMs: diff(m.done, m.send)
  }
}

export interface TurnTimingRecord extends TurnTiming, TurnTags {
  at: string
}

export function turnTimingRecord(t: TurnTiming, tags: TurnTags): TurnTimingRecord {
  return { at: new Date().toISOString(), ...tags, ...t }
}

export function formatTurnTiming(t: TurnTiming, tags: TurnTags): string {
  const ms = (n: number | null): string => (n == null ? '—' : `${n}ms`)
  const parts = [
    `[turn timing] ${tags.sessionId}`,
    tags.resume ? 'resume' : 'fresh',
    tags.model,
    `startup=${ms(t.startupMs)}`,
    `model_ttft=${ms(t.modelTtftMs)}`,
    `total_ttft=${ms(t.totalTtftMs)}`,
    `turn_total=${ms(t.turnTotalMs)}`
  ]
  if (tags.cacheReadTokens != null || tags.inputTokens != null) {
    parts.push(`cache_read=${tags.cacheReadTokens ?? 0}`, `input=${tags.inputTokens ?? 0}`)
  }
  if (tags.cacheCreationTokens != null) parts.push(`cache_write=${tags.cacheCreationTokens}`)
  if (tags.outputTokens != null) parts.push(`output=${tags.outputTokens}`)
  const wrote = tags.cacheCreationTokens ?? 0
  const read = tags.cacheReadTokens ?? 0
  if (wrote > 0 || read > 0) parts.push(wrote > read ? 'cache=COLD-MISS' : 'cache=WARM')
  return parts.join(' · ')
}
