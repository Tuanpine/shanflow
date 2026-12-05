// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, EngineState, ModelId, ProviderId, SupportedModel, ThinkingMode } from '@shared/protocol'
import { nominalContextWindow, priceVsOpus } from '@shared/protocol'
import { isCodexModel, modelEngine, sessionEngine } from '@shared/codex'
import { engineDefaults } from '@shared/options'
import { parseProviderModel } from '@shared/providers'
import type { State } from '../../store/types'
import { tileEngines, type TileState } from '../../store/engine-ready'
import { BLOCKING_STATES } from '../engines/engine-copy'
import { burnThresholdFor, fmtBurn } from '../lib/burn'
import { listedModel } from '../lib/model-label'

type OfferState = Pick<State, 'supportedModels' | 'engineAuth'>
type NewViewState = OfferState & TileState & Pick<State, 'newSessionEngine'>
type PillState = NewViewState & Pick<State, 'activeId' | 'sessions'>
type ModelPillState = PillState & Pick<State, 'effectiveOptions'>
type AppTierState = Pick<State, 'model' | 'thinking' | 'codexModel' | 'codexThinking'>

const INSTALLED_UNUSABLE: ReadonlySet<EngineState> = new Set(['signed-out', 'rejected', 'unsupported', 'cant-start'])

const codexState = (s: OfferState): EngineState => s.engineAuth.codex?.state ?? 'unknown'

export function codexOffered(s: OfferState): boolean {
  return s.supportedModels.some((m) => isCodexModel(m.value)) || INSTALLED_UNUSABLE.has(codexState(s))
}

export function engineAvailable(s: OfferState, engine: AgentEngine): boolean {
  return engine === 'claude' || (codexOffered(s) && !BLOCKING_STATES.has(codexState(s)))
}

export function codexStartBlocked(s: PillState): boolean {
  return isNewCodexView(s) && BLOCKING_STATES.has(codexState(s))
}

export function newViewEngine(s: NewViewState): AgentEngine {
  const tiles = tileEngines(s)
  return tiles.includes(s.newSessionEngine) ? s.newSessionEngine : (tiles[0] ?? 'claude')
}

export function pillEngine(s: PillState): AgentEngine {
  const session = s.activeId ? s.sessions.find((x) => x.id === s.activeId) : undefined
  return session ? sessionEngine(session) : newViewEngine(s)
}

export function modelWindowLabel(
  m: Pick<SupportedModel, 'value' | 'description' | 'resolvedModel'>,
  liveWindow?: number
): string {
  if (liveWindow && liveWindow > 0) return fmtBurn(liveWindow)
  if (isCodexModel(m.value) || parseProviderModel(m.value).provider) return '—'
  return fmtBurn(nominalContextWindow(m))
}

export function engineModels(models: SupportedModel[], engine: AgentEngine): SupportedModel[] {
  return models.filter((m) => modelEngine(m.value) === engine && listedModel(m.value, models) === m.value)
}

export function scopeModels(
  models: SupportedModel[],
  prov: ProviderId | null,
  engine: AgentEngine = 'claude'
): SupportedModel[] {
  const own = engineModels(models, engine)
  return engine === 'codex' ? own : own.filter((m) => parseProviderModel(m.value).provider === prov)
}

export function isNewCodexView(s: PillState): boolean {
  return !s.activeId && newViewEngine(s) === 'codex'
}

export function appTier(s: AppTierState, engine: AgentEngine): { model: ModelId; thinking: ThinkingMode } {
  return engineDefaults(engine, undefined, s)
}

export function upSwitchBurns(engine: AgentEngine, from: ModelId, to: ModelId, contextTokens: number): boolean {
  return engine !== 'codex' && priceVsOpus(to) > priceVsOpus(from) && contextTokens >= burnThresholdFor(to)
}

export function pillModel(s: ModelPillState): ModelId {
  return isNewCodexView(s) ? s.effectiveOptions(null, 'codex').model : s.effectiveOptions(s.activeId).model
}
