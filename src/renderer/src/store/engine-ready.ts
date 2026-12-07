// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, EngineState, ExternalEngine } from '@shared/protocol'
import { ENGINE_IDS, EXTERNAL_ENGINES, modelEngine } from '@shared/engines'
import type { State } from './types'
import { claudeSignedOut } from './sign-in-state'

type ReadyState = Pick<State, 'claudeSignedIn' | 'authError' | 'account' | 'engineAuth'>
export type TileState = Pick<State, 'claudeSignedIn' | 'authError' | 'claudeCodeInstalled' | 'engineAuth' | 'supportedModels'>

const claudeReady = (s: ReadyState): boolean => !claudeSignedOut(s) && (s.claudeSignedIn === true || !!s.account.claude?.email)

export function readyEngines(s: ReadyState): AgentEngine[] {
  return [...(claudeReady(s) ? (['claude'] as const) : []), ...EXTERNAL_ENGINES.filter((e) => s.engineAuth[e]?.state === 'ready')]
}

export type EngineNeed = 'add' | 'sign-in'

export function engineNeed(s: TileState, engine: AgentEngine): EngineNeed | null {
  if (engine === 'claude') return claudeSignedOut(s) ? (s.claudeCodeInstalled ? 'sign-in' : 'add') : null
  const auth = s.engineAuth[engine]
  if (auth?.state === 'missing') return 'add'
  return auth?.state === 'signed-out' || (auth?.state === 'rejected' && auth.account !== 'apiKey') ? 'sign-in' : null
}

const BLOCKED: ReadonlySet<EngineState> = new Set(['signed-out', 'rejected', 'unsupported', 'cant-start'])

const externalTile = (s: TileState, engine: ExternalEngine): boolean =>
  engineNeed(s, engine) !== 'add' &&
  (s.engineAuth[engine]?.state === 'ready' ||
    s.supportedModels.some((m) => modelEngine(m.value) === engine) ||
    BLOCKED.has(s.engineAuth[engine]?.state ?? 'unknown'))

export function tileEngines(s: TileState): AgentEngine[] {
  return [...(engineNeed(s, 'claude') === 'add' ? [] : (['claude'] as const)), ...EXTERNAL_ENGINES.filter((e) => externalTile(s, e))]
}

export const missingEngines = (s: TileState): AgentEngine[] => ENGINE_IDS.filter((e) => engineNeed(s, e) === 'add')
