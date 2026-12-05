// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { trace } from '../components/lib/trace'
import type { StoreGet } from './slices/kit'

const log = trace('store')

const STALE_MS = 60 * 60 * 1000
let readAt = 0

export const catalogStale = (): boolean => readAt > 0 && Date.now() - readAt > STALE_MS

export async function fetchSupportedModels(get: StoreGet): Promise<void> {
  try {
    const models = await window.api.getSupportedModels()
    if (models.length === 0) return
    readAt = Date.now()
    get().setSupportedModels(models)
  } catch (err) {
    log.warn('getSupportedModels-failed', { err: String(err) })
  }
}
