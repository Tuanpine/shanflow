// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ThinkingDisplay } from '@shared/protocol'
import type { ThreadItem } from '../../../store'
import { withoutHiddenThinking } from '../blocks'

export const THINK_ERASE_MS = 800
export const THINK_CLOSE_MS = 300
const DROP_MS = THINK_ERASE_MS + THINK_CLOSE_MS + 50
const THINK_SWAP_ERASE_MS = 400
const SWAP_DROP_MS = THINK_SWAP_ERASE_MS + 50

export type Departure = 'park' | 'swap' | 'flow'
export type Departures = Record<string, Departure>

const NONE: Departures = {}

export const DepartureContext = createContext(NONE)

export function useDeparture(id: string): Departure | undefined {
  return useContext(DepartureContext)[id]
}

const NO_IDS: ReadonlySet<string> = new Set()

export const CoveredContext = createContext(NO_IDS)

export function useCoveredBySwap(id: string): boolean {
  return useContext(CoveredContext).has(id)
}

const swept = new Set<string>()
export const wasSwept = (id: string): boolean => swept.has(id)
export const clearSwept = (id: string): void => {
  swept.delete(id)
}

function classify(
  items: ThreadItem[],
  id: string,
  claims: Record<string, boolean>,
  streaming: boolean
): Departure {
  if (claims[id] === false) return 'flow'
  const i = items.findIndex((it) => it.id === id)
  if (i === items.length - 1) return 'park'
  return streaming && i === items.length - 2 ? 'swap' : 'flow'
}

function trackDepartures(
  held: Departures,
  gone: Set<string>,
  shown: Set<string>,
  how: (id: string) => Departure
): Departures {
  let next = held
  const edit = (): Departures => (next === held ? (next = { ...held }) : next)
  for (const id of gone) if (!shown.has(id) && !(id in held)) edit()[id] = how(id)
  for (const id of Object.keys(held)) if (shown.has(id)) delete edit()[id]
  return next
}

function repark(held: Departures, lastId: string | undefined, streaming: boolean): Departures {
  let next = held
  for (const id of Object.keys(held)) {
    if (held[id] !== 'park') continue
    const to = id !== lastId ? 'swap' : streaming ? undefined : 'flow'
    if (to) (next === held ? (next = { ...held }) : next)[id] = to
  }
  return next
}

export function useHiddenThinking(
  items: ThreadItem[],
  posture: ThinkingDisplay,
  claims: Record<string, boolean>,
  streaming: boolean
): { items: ThreadItem[]; departures: Departures; covered: ReadonlySet<string> } {
  const bare = posture === 'hidden' ? withoutHiddenThinking(items, claims) : items
  const [held, setHeld] = useState(NONE)
  const [seen, setSeen] = useState({ key: '', ids: new Set<string>() })

  const nowIds = new Set<string>()
  for (const it of bare) if (it.role === 'thinking') nowIds.add(it.id)
  const nowKey = [...nowIds].join('\n')
  let next = held
  if (nowKey !== seen.key) {
    setSeen({ key: nowKey, ids: nowIds })
    next = trackDepartures(held, seen.ids, nowIds, (id) => classify(items, id, claims, streaming))
  }
  next = repark(next, items[items.length - 1]?.id, streaming)
  if (next !== held) setHeld(next)

  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  useEffect(() => {
    const timers = timersRef.current
    for (const [id, mode] of Object.entries(held)) {
      if (mode === 'park' || timers.has(id)) continue
      swept.add(id)
      const t = setTimeout(() => {
        timers.delete(id)
        setHeld((h) => {
          const rest = { ...h }
          delete rest[id]
          return rest
        })
      }, mode === 'swap' ? SWAP_DROP_MS : DROP_MS)
      timers.set(id, t)
    }
    for (const [id, t] of timers) {
      if (held[id] === undefined || held[id] === 'park') {
        clearTimeout(t)
        timers.delete(id)
      }
    }
  }, [held])
  useEffect(() => {
    seen.ids.forEach(clearSwept)
  }, [seen])
  useEffect(() => {
    const timers = timersRef.current
    return () => timers.forEach(clearTimeout)
  }, [])

  const coveredKey = Object.entries(next)
    .filter(([, mode]) => mode === 'swap')
    .map(([id]) => items[items.findIndex((it) => it.id === id) + 1])
    .filter((it) => it?.role === 'assistant')
    .map((it) => it!.id)
    .join('\n')
  const covered = useMemo(
    () => (coveredKey ? new Set(coveredKey.split('\n')) : NO_IDS),
    [coveredKey]
  )

  const ids = Object.keys(next)
  if (posture !== 'hidden' || !ids.length) return { items: bare, departures: next, covered }
  const heldSet = new Set(ids)
  const kept = items.filter(
    (it) => it.role !== 'thinking' || it.streaming || claims[it.id] === true || heldSet.has(it.id)
  )
  return { items: kept, departures: next, covered }
}
