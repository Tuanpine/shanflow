// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineAuth, EngineRecheck, ExternalEngine, UsageDimValue } from '@shared/protocol'
import { EXTERNAL_ENGINES, modelEngine } from '@shared/engines'
import type { EventHandlers, Slice, StoreGet, StoreSet } from './kit'
import { trace } from '../../components/lib/trace'
import { usage } from '../../usage'

const api = window.api
const evlog = trace('event')
const log = trace('store')

export interface EngineAuthSlice {
  engineAuth: Partial<Record<ExternalEngine, EngineAuth>>
  engineChecking: boolean
  loadEngineAuth(recheck?: EngineRecheck, engine?: ExternalEngine): Promise<void>
  checkEngineAgain(recheck: EngineRecheck, engine?: ExternalEngine): Promise<void>
  chooseEngineBinary(): Promise<void>
  clearEngineBinary(): Promise<void>
  downloadEngine(): Promise<void>
}

const downloadResult = (auth: EngineAuth | undefined): UsageDimValue<'result'> => {
  if (auth?.download?.error) return 'failed'
  return auth?.state === 'missing' || auth?.state === 'unsupported' ? 'cancelled' : 'ok'
}

const quietLoads = new Map<string, Promise<void>>()

const loadModels = async (get: StoreGet): Promise<void> => {
  try {
    const models = await api.getSupportedModels()
    if (models.length > 0) get().setSupportedModels(models)
  } catch (err) {
    log.warn('getSupportedModels-failed', { err: String(err) })
  }
}

const refetchModels = (get: StoreGet, auth: EngineAuth, before: EngineAuth | undefined): void => {
  if (auth.state !== 'ready' || auth.modelCount === 0) return
  const listed = get().supportedModels.some((m) => modelEngine(m.value) === auth.engine)
  const changed = before?.state !== 'ready' || before.modelCount !== auth.modelCount
  if (listed && !changed) return
  void loadModels(get)
}

const storeAuth = (set: StoreSet, get: StoreGet, auth: EngineAuth | undefined): void => {
  if (!auth) return
  const before = get().engineAuth[auth.engine]
  set((s) => ({ engineAuth: { ...s.engineAuth, [auth.engine]: auth } }))
  refetchModels(get, auth, before)
}

const fetchOne = async (set: StoreSet, get: StoreGet, engine: ExternalEngine, recheck: EngineRecheck | undefined): Promise<void> => {
  try {
    storeAuth(set, get, await api.getEngineAuth(engine, recheck))
  } catch (err) {
    log.warn('getEngineAuth-failed', { engine, recheck, err: String(err) })
  }
}

const fetchAuth = async (set: StoreSet, get: StoreGet, recheck: EngineRecheck | undefined, engines = EXTERNAL_ENGINES): Promise<void> => {
  await Promise.all(engines.map((e) => fetchOne(set, get, e, recheck)))
}

export const createEngineAuthSlice: Slice<EngineAuthSlice> = (set, get) => ({
  engineAuth: {},
  engineChecking: false,

  loadEngineAuth: (recheck, engine) => {
    const engines = engine ? [engine] : EXTERNAL_ENGINES
    if (recheck === 'restart') return fetchAuth(set, get, recheck, engines)
    const key = `${recheck ?? 'first'}:${engine ?? ''}`
    const inFlight = quietLoads.get(key)
    if (inFlight) return inFlight
    const load = fetchAuth(set, get, recheck, engines).finally(() => quietLoads.delete(key))
    quietLoads.set(key, load)
    return load
  },

  checkEngineAgain: async (recheck, engine) => {
    set({ engineChecking: true })
    try {
      await fetchAuth(set, get, recheck, engine ? [engine] : EXTERNAL_ENGINES)
    } finally {
      set({ engineChecking: false })
    }
  },

  chooseEngineBinary: async () => storeAuth(set, get, await api.chooseEngineBinary('codex')),

  clearEngineBinary: async () => storeAuth(set, get, await api.clearEngineBinary('codex')),

  downloadEngine: async () => {
    usage.count('signIn.started', { way: 'codex-download' })
    const auth = await api.downloadEngine('codex')
    storeAuth(set, get, auth)
    usage.count('signIn.ended', { way: 'codex-download', result: downloadResult(auth) })
  }
})

export const engineAuthEvents: EventHandlers<'engine.auth'> = {
  'engine.auth': (set, get, e) => {
    evlog('engine.auth', { engine: e.auth.engine, state: e.auth.state })
    storeAuth(set, get, e.auth)
  }
}
