// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, ColdWriteRisk, NearLimitSessionRow } from '@shared/protocol'
import { logger } from '../../platform/logger'

type RowFacts = Pick<NearLimitSessionRow, 'engine' | 'actions' | 'listWhenIdle'>

const CLAUDE_ROW: RowFacts = { engine: 'claude', actions: ['stop'], listWhenIdle: true }
const CODEX_ROW: RowFacts = { engine: 'codex', actions: ['stop'], listWhenIdle: false }

export interface NearLimitRosterSource {
  warmSessionIds(): string[]
  runningIds(): string[]
  coldWriteRisk(sessionId: string): ColdWriteRisk
  isLarge(sessionId: string): boolean
  engineOf(sessionId: string): AgentEngine
}

const log = logger('near-limit')

function claudeRow(source: NearLimitRosterSource, sessionId: string, running: boolean): NearLimitSessionRow {
  try {
    const risk = source.coldWriteRisk(sessionId)
    const state = running ? 'running' : risk.atRisk ? 'cold' : 'warm'
    const large = source.isLarge(sessionId)
    return { sessionId, state, ...(risk.estTokens !== undefined ? { tokens: risk.estTokens } : {}), ...(large ? { large } : {}), ...CLAUDE_ROW }
  } catch (e) {
    log.warn(`[${sessionId.slice(0, 8)}] roster row unreadable: ${String(e)}`)
    return { sessionId, state: running ? 'running' : 'warm', ...CLAUDE_ROW }
  }
}

export function nearLimitRoster(source: NearLimitRosterSource, queued: readonly string[]): NearLimitSessionRow[] {
  const running = new Set(source.runningIds())
  const claude = source.warmSessionIds().map((sessionId) => claudeRow(source, sessionId, running.has(sessionId)))
  const codex = [...new Set([...running, ...queued])].filter((id) => source.engineOf(id) === 'codex')
  return [
    ...claude,
    ...codex.map((sessionId): NearLimitSessionRow => ({ sessionId, state: running.has(sessionId) ? 'running' : 'warm', ...CODEX_ROW }))
  ]
}
