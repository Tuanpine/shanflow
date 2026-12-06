// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, EngineState, ExternalEngine, ModelId, OptionOverrides, ProviderId, SupportedModel, ThinkingMode } from '@shared/protocol'
import { nominalContextWindow, priceVsOpus } from '@shared/protocol'
import { ENGINES, ENGINE_IDS, EXTERNAL_ENGINES, isExternalEngine, modelEngine, sessionEngine } from '@shared/engines'
import { engineDefaults, type AppTier } from '@shared/options'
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
type AppTierState = Pick<State, 'model' | 'thinking' | 'codexModel' | 'codexThinking' | 'antigravityModel' | 'antigravityThinking'>

const INSTALLED_UNUSABLE: ReadonlySet<EngineState> = new Set(['signed-out', 'rejected', 'unsupported', 'cant-start'])

const authState = (s: OfferState, engine: ExternalEngine): EngineState => s.engineAuth[engine]?.state ?? 'unknown'

export function engineOffered(s: OfferState, engine: ExternalEngine): boolean {
  return s.supportedModels.some((m) => modelEngine(m.value) === engine) || INSTALLED_UNUSABLE.has(authState(s, engine))
}

export function codexOffered(s: OfferState): boolean {
  return engineOffered(s, 'codex')
}

export const offeredEngines = (s: OfferState): AgentEngine[] => ENGINE_IDS.filter((e) => !isExternalEngine(e) || engineOffered(s, e))

export const offeredExternal = (s: OfferState): ExternalEngine[] => EXTERNAL_ENGINES.filter((e) => engineOffered(s, e))

export function engineAvailable(s: OfferState, engine: AgentEngine): boolean {
  return !isExternalEngine(engine) || (engineOffered(s, engine) && !BLOCKING_STATES.has(authState(s, engine)))
}

export function startBlocked(s: PillState): boolean {
  const e = newEngineView(s)
  return !!e && BLOCKING_STATES.has(authState(s, e))
}

export function newViewEngine(s: NewViewState): AgentEngine {
  const tiles = tileEngines(s)
  return tiles.includes(s.newSessionEngine) ? s.newSessionEngine : (tiles[0] ?? 'claude')
}

export function newEngineView(s: PillState): ExternalEngine | undefined {
  const e = s.activeId ? 'claude' : newViewEngine(s)
  return isExternalEngine(e) ? e : undefined
}

export function optionPatch(s: PillState, kind: 'model' | 'thinking', value: string): OptionOverrides {
  const keys = ENGINES[newEngineView(s) ?? 'claude'].settingsKeys
  return { [keys ? keys[kind] : kind]: value }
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
  if (modelEngine(m.value) !== 'claude' || parseProviderModel(m.value).provider) return '—'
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
  return isExternalEngine(engine) ? own : own.filter((m) => parseProviderModel(m.value).provider === prov)
}

export const appTierOf = (s: AppTierState): AppTier => ({
  model: s.model,
  thinking: s.thinking,
  codexModel: s.codexModel,
  codexThinking: s.codexThinking,
  antigravityModel: s.antigravityModel,
  antigravityThinking: s.antigravityThinking
})

export function appTier(s: AppTierState, engine: AgentEngine): { model: ModelId; thinking: ThinkingMode } {
  return engineDefaults(engine, undefined, s)
}

export function upSwitchBurns(engine: AgentEngine, from: ModelId, to: ModelId, contextTokens: number): boolean {
  return engine === 'claude' && priceVsOpus(to) > priceVsOpus(from) && contextTokens >= burnThresholdFor(to)
}

export function pillModel(s: ModelPillState): ModelId {
  return s.effectiveOptions(s.activeId, newEngineView(s)).model
}
