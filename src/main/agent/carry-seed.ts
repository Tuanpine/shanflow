// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { query, type SDKMessage, type SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { nominalContextWindow, type AgentEngine, type HistoryPage } from '@shared/protocol'
import type { CarriedConversation, CarrySeedParams } from '../ports'
import { carryBudget, cutBeforePrompt, renderCarry } from '../transcript'
import { logger } from '../platform/logger'
import { inertSessionOptions } from './aside-fork'
import { loginShellEnvReady } from './env'
import { buildUserMessage } from './messages'
import { resolveModelAlias } from './models'

const log = logger('agent/carry-seed')

const SEED_TIMEOUT_MS = 60_000

export interface SeedFrom {
  engine: AgentEngine
  budget?: number | undefined
}

export async function seedCarriedSession(
  history: HistoryPage,
  anchor: string | undefined,
  seed: CarrySeedParams,
  from: SeedFrom
): Promise<CarriedConversation | undefined> {
  const budget = from.budget ?? carryBudget(nominalContextWindow({ value: resolveModelAlias(seed.model) ?? seed.model, description: '' }))
  const carry = renderCarry(cutBeforePrompt(history.items, anchor), from.engine, budget)
  if (!carry) return undefined
  await loginShellEnvReady()
  await writeSeed(carry.text, seed)
  log.info(`[${seed.sessionId.slice(0, 8)}] carried ${carry.turns} turns (${carry.omitted} omitted, ${carry.text.length} chars)`)
  return { agentSessionId: seed.agentSessionId, turns: carry.turns, summary: false, omitted: carry.omitted }
}

async function* seedInput(text: string): AsyncIterable<SDKUserMessage> {
  yield { ...buildUserMessage(text, undefined, ''), shouldQuery: false, client_composed: true }
}

async function writeSeed(text: string, seed: CarrySeedParams): Promise<void> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), SEED_TIMEOUT_MS)
  let stderr = ''
  const options = inertSessionOptions(seed, abort, (chunk) => {
    stderr = (stderr + chunk).slice(-2000)
  })
  let result: SDKMessage | undefined
  try {
    for await (const m of query({ prompt: seedInput(text), options: { ...options, sessionId: seed.agentSessionId } }))
      if (m.type === 'result') result = m
  } catch (e) {
    throw new Error(`The carried history couldn’t be written: ${e instanceof Error ? e.message : String(e)} ${stderr.trim()}`)
  } finally {
    clearTimeout(timer)
  }
  if (result?.type !== 'result' || result.subtype !== 'success' || result.session_id !== seed.agentSessionId)
    throw new Error(`The carried history couldn’t be written. ${stderr.trim()}`)
}
