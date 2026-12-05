// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CycleFact, FramedAs, SessionFacts, TokenTurn } from './transcript-facts'

export interface CompactFacts {
  cycles: CycleFact[]
  lastAssistantAt: number
  currentModel: string | null
  models: string[]
  turns: TurnColumns
  promptsAt: number[]
  framedAs?: FramedAs
}

interface TurnColumns {
  at: number[]
  tokens: number[]
  model: number[]
  cacheRead: number[]
  inputTotal: number[]
  cacheWrite: number[]
  cacheWrite1h: number[]
  messageId: (string | null)[]
}

const COLUMNS = ['at', 'tokens', 'model', 'cacheRead', 'inputTotal', 'cacheWrite', 'cacheWrite1h', 'messageId'] as const

function toDeltas(values: readonly number[]): number[] {
  let prev = 0
  return values.map((v) => {
    const d = v - prev
    prev = v
    return d
  })
}

function fromDeltas(deltas: readonly number[]): number[] {
  let sum = 0
  return deltas.map((d) => (sum += d))
}

function modelIndex(models: Map<string, number>, model: string | null): number {
  if (model === null) return -1
  const known = models.get(model)
  if (known !== undefined) return known
  models.set(model, models.size)
  return models.size - 1
}

function encodeTurns(turns: readonly TokenTurn[], models: Map<string, number>): TurnColumns {
  const c: TurnColumns = { at: [], tokens: [], model: [], cacheRead: [], inputTotal: [], cacheWrite: [], cacheWrite1h: [], messageId: [] }
  for (const t of turns) {
    c.at.push(t.at)
    c.tokens.push(t.tokens)
    c.model.push(modelIndex(models, t.model))
    c.cacheRead.push(t.cacheRead)
    c.inputTotal.push(t.inputTotal)
    c.cacheWrite.push(t.cacheWrite ?? 0)
    c.cacheWrite1h.push(t.cacheWrite1h ?? 0)
    c.messageId.push(t.messageId ?? null)
  }
  return { ...c, at: toDeltas(c.at) }
}

function hydrateTurns(c: TurnColumns, models: readonly string[]): TokenTurn[] {
  const at = fromDeltas(c.at)
  return at.map((when, i) => {
    const id = c.messageId[i]
    return {
      at: when,
      tokens: c.tokens[i] ?? 0,
      model: models[c.model[i] ?? -1] ?? null,
      cacheRead: c.cacheRead[i] ?? 0,
      inputTotal: c.inputTotal[i] ?? 0,
      cacheWrite: c.cacheWrite[i] ?? 0,
      cacheWrite1h: c.cacheWrite1h[i] ?? 0,
      ...(id ? { messageId: id } : {})
    }
  })
}

export function encodeFacts(facts: SessionFacts): CompactFacts {
  const models = new Map<string, number>()
  const turns = encodeTurns(facts.tokenTurns, models)
  return {
    cycles: facts.cycles,
    lastAssistantAt: facts.lastAssistantAt,
    currentModel: facts.currentModel,
    models: [...models.keys()],
    turns,
    promptsAt: toDeltas(facts.promptsAt),
    ...(facts.framedAs ? { framedAs: facts.framedAs } : {})
  }
}

export function hydrateFacts(c: CompactFacts): SessionFacts {
  return {
    cycles: c.cycles,
    lastAssistantAt: c.lastAssistantAt,
    currentModel: c.currentModel,
    tokenTurns: hydrateTurns(c.turns, c.models),
    promptsAt: fromDeltas(c.promptsAt),
    ...(c.framedAs ? { framedAs: c.framedAs } : {})
  }
}

export function isCompactFacts(v: unknown): v is CompactFacts {
  const c = v as Partial<CompactFacts> | null
  if (typeof c !== 'object' || c === null || typeof c.turns !== 'object' || c.turns === null) return false
  if (!Array.isArray(c.cycles) || !Array.isArray(c.models) || !Array.isArray(c.promptsAt)) return false
  const turns = c.turns
  const n = turns.at?.length
  return COLUMNS.every((k) => Array.isArray(turns[k]) && turns[k].length === n)
}
