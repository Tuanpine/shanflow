// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TmApi } from './contract'

export function tmApi(): TmApi | null {
  const api = window.api as unknown as Partial<TmApi>
  return typeof api.onTimeline === 'function' ? (api as TmApi) : null
}
