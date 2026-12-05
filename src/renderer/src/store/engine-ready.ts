// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, EngineState } from '@shared/protocol'
import { isCodexModel } from '@shared/codex'
import type { State } from './types'
import { claudeSignedOut } from './sign-in-state'

type ReadyState = Pick<State, 'claudeSignedIn' | 'authError' | 'account' | 'engineAuth'>
export type TileState = Pick<State, 'claudeSignedIn' | 'authError' | 'claudeCodeInstalled' | 'engineAuth' | 'supportedModels'>

const claudeReady = (s: ReadyState): boolean => !claudeSignedOut(s) && (s.claudeSignedIn === true || !!s.account.claude?.email)

export function readyEngines(s: ReadyState): AgentEngine[] {
  const codex = s.engineAuth.codex?.state === 'ready'
  return [...(claudeReady(s) ? (['claude'] as const) : []), ...(codex ? (['codex'] as const) : [])]
}

export type EngineNeed = 'add' | 'sign-in'

export function engineNeed(s: TileState, engine: AgentEngine): EngineNeed | null {
  if (engine === 'claude') return claudeSignedOut(s) ? (s.claudeCodeInstalled ? 'sign-in' : 'add') : null
  const codex = s.engineAuth.codex
  if (codex?.state === 'missing') return 'add'
  return codex?.state === 'signed-out' || (codex?.state === 'rejected' && codex.account !== 'apiKey') ? 'sign-in' : null
}

const CODEX_BLOCKED: ReadonlySet<EngineState> = new Set(['rejected', 'unsupported', 'cant-start'])

const codexTile = (s: TileState): boolean =>
  engineNeed(s, 'codex') === null &&
  (s.engineAuth.codex?.state === 'ready' ||
    s.supportedModels.some((m) => isCodexModel(m.value)) ||
    CODEX_BLOCKED.has(s.engineAuth.codex?.state ?? 'unknown'))

export function tileEngines(s: TileState): AgentEngine[] {
  return [...(engineNeed(s, 'claude') ? [] : (['claude'] as const)), ...(codexTile(s) ? (['codex'] as const) : [])]
}

export type EngineAdd = { engine: AgentEngine; need: EngineNeed }

export function engineToAdd(s: TileState): EngineAdd | null {
  for (const engine of ['claude', 'codex'] as const) {
    const need = engineNeed(s, engine)
    if (need) return { engine, need }
  }
  return null
}
