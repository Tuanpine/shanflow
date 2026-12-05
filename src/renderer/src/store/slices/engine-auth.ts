// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineAuth, EngineRecheck, ExternalEngine, UsageDimValue } from '@shared/protocol'
import { isCodexModel } from '@shared/codex'
import type { EventHandlers, Slice, StoreGet, StoreSet } from './kit'
import { trace } from '../../components/lib/trace'
import { usage } from '../../usage'

const api = window.api
const evlog = trace('event')
const log = trace('store')

export interface EngineAuthSlice {
  engineAuth: Partial<Record<ExternalEngine, EngineAuth>>
  engineChecking: boolean
  loadEngineAuth(recheck?: EngineRecheck): Promise<void>
  checkEngineAgain(recheck: EngineRecheck): Promise<void>
  chooseEngineBinary(): Promise<void>
  clearEngineBinary(): Promise<void>
  downloadEngine(): Promise<void>
}

const downloadResult = (auth: EngineAuth | undefined): UsageDimValue<'result'> => {
  if (auth?.download?.error) return 'failed'
  return auth?.state === 'missing' || auth?.state === 'unsupported' ? 'cancelled' : 'ok'
}

const quietLoads = new Map<EngineRecheck | 'first', Promise<void>>()

const storeAuth = (set: StoreSet, auth: EngineAuth | undefined): void => {
  if (auth) set((s) => ({ engineAuth: { ...s.engineAuth, [auth.engine]: auth } }))
}

const fetchAuth = async (set: StoreSet, recheck: EngineRecheck | undefined): Promise<void> => {
  try {
    storeAuth(set, await api.getEngineAuth('codex', recheck))
  } catch (err) {
    log.warn('getEngineAuth-failed', { recheck, err: String(err) })
  }
}

const refetchModels = (get: StoreGet, auth: EngineAuth): void => {
  if (auth.state !== 'ready' || auth.modelCount === 0 || get().supportedModels.some((m) => isCodexModel(m.value))) return
  api
    .getSupportedModels()
    .then((models) => {
      if (models.length > 0) get().setSupportedModels(models)
    })
    .catch((err: unknown) => log.warn('getSupportedModels-failed', { err: String(err) }))
}

export const createEngineAuthSlice: Slice<EngineAuthSlice> = (set) => ({
  engineAuth: {},
  engineChecking: false,

  loadEngineAuth: (recheck) => {
    const key = recheck ?? 'first'
    const inFlight = quietLoads.get(key)
    if (inFlight) return inFlight
    const load = fetchAuth(set, recheck).finally(() => quietLoads.delete(key))
    quietLoads.set(key, load)
    return load
  },

  checkEngineAgain: async (recheck) => {
    set({ engineChecking: true })
    try {
      await fetchAuth(set, recheck)
    } finally {
      set({ engineChecking: false })
    }
  },

  chooseEngineBinary: async () => storeAuth(set, await api.chooseEngineBinary('codex')),

  clearEngineBinary: async () => storeAuth(set, await api.clearEngineBinary('codex')),

  downloadEngine: async () => {
    usage.count('signIn.started', { way: 'codex-download' })
    const auth = await api.downloadEngine('codex')
    storeAuth(set, auth)
    usage.count('signIn.ended', { way: 'codex-download', result: downloadResult(auth) })
  }
})

export const engineAuthEvents: EventHandlers<'engine.auth'> = {
  'engine.auth': (set, get, e) => {
    evlog('engine.auth', { engine: e.auth.engine, state: e.auth.state })
    storeAuth(set, e.auth)
    refetchModels(get, e.auth)
  }
}
