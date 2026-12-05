// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo } from 'react'
import { create } from 'zustand'
import type { ThreadItem } from './types'

export const MIN_LIVE_MS = 1200

const openedAt = new Map<string, number>()
const key = (sid: string, id: string): string => `${sid}\u0000${id}`

const useHeld = create<{ held: Record<string, ReadonlySet<string>> }>(() => ({ held: {} }))

function editHeld(sid: string, edit: (ids: Set<string>) => void): void {
  useHeld.setState((s) => {
    const ids = new Set(s.held[sid])
    edit(ids)
    return { held: { ...s.held, [sid]: ids } }
  })
}

export function cardOpened(sid: string, id: string): void {
  const k = key(sid, id)
  if (!openedAt.has(k)) openedAt.set(k, Date.now())
}

export function cardSettled(sid: string, id: string): void {
  const k = key(sid, id)
  const at = openedAt.get(k)
  openedAt.delete(k)
  const wait = at === undefined ? 0 : at + MIN_LIVE_MS - Date.now()
  if (wait <= 0) return
  editHeld(sid, (ids) => ids.add(id))
  setTimeout(() => editHeld(sid, (ids) => ids.delete(id)), wait)
}

export function releaseHolds(sid: string): void {
  for (const k of openedAt.keys()) if (k.startsWith(key(sid, ''))) openedAt.delete(k)
  if (useHeld.getState().held[sid]?.size) editHeld(sid, (ids) => ids.clear())
}

export function useHeldItems(sid: string, items: ThreadItem[]): ThreadItem[] {
  const ids = useHeld((s) => s.held[sid])
  return useMemo(() => {
    if (!ids?.size) return items
    return items.map((it) =>
      it.role === 'action' && ids.has(it.id) ? { ...it, card: { ...it.card, status: 'running' as const } } : it
    )
  }, [items, ids])
}
