// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { StoreApi } from 'zustand'

function readIds(key: string): Record<string, true> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (!Array.isArray(ids)) return {}
    return Object.fromEntries(ids.filter((id): id is string => typeof id === 'string').map((id) => [id, true as const]))
  } catch {
    return {}
  }
}

export function keptIds<S>(store: StoreApi<S>, key: string, pick: (s: S) => Record<string, boolean>): Record<string, true> {
  store.subscribe((s, prev) => {
    const ids = pick(s)
    if (ids !== pick(prev)) localStorage.setItem(key, JSON.stringify(Object.keys(ids).filter((id) => ids[id])))
  })
  return readIds(key)
}
