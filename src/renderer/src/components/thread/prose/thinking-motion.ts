// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { ThreadItem } from '../../../store'
import { THINK_ERASE_MS, wasSwept, clearSwept, type Departure } from '../hooks/useThinkingDeparture'

type ThinkingItem = Extract<ThreadItem, { role: 'thinking' }>

function useSettleMorph(streaming: boolean, enabled: boolean): { morphing: boolean; showLive: boolean } {
  const [phase, setPhase] = useState<'idle' | 'dip' | 'resolve'>('idle')
  const prev = useRef(streaming)
  useEffect(() => {
    const was = prev.current
    prev.current = streaming
    if (!was || streaming || !enabled) return
    setPhase('dip')
    const a = setTimeout(() => setPhase('resolve'), 120)
    const b = setTimeout(() => setPhase('idle'), 320)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [streaming, enabled])
  return { morphing: phase !== 'idle', showLive: phase === 'dip' }
}

function useBornSweep(item: ThinkingItem): boolean {
  const [born, setBorn] = useState(() => item.streaming === true || wasSwept(item.id))
  useEffect(() => {
    clearSwept(item.id)
    if (!born) return
    const t = setTimeout(() => setBorn(false), 650)
    return () => clearTimeout(t)
  }, [])
  return born
}

function useGapClose(
  el: RefObject<HTMLDivElement | null>,
  departing: boolean,
  byHand: boolean
): boolean {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    const row = el.current
    if (!departing || !row) return
    row.style.height = `${row.offsetHeight}px`
    let outer = 0
    let inner = 0
    let wait: ReturnType<typeof setTimeout> | undefined
    if (byHand)
      outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setGone(true))
      })
    else wait = setTimeout(() => setGone(true), THINK_ERASE_MS)
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
      clearTimeout(wait)
      setGone(false)
      row.style.height = ''
      row.style.margin = ''
    }
  }, [departing, byHand, el])
  useEffect(() => {
    const row = el.current
    if (gone && row) {
      row.style.height = '0px'
      row.style.margin = '0'
    }
  }, [gone, el])
  return gone
}

function usePinnedSwap(el: RefObject<HTMLDivElement | null>, swapping: boolean): void {
  useLayoutEffect(() => {
    const row = el.current
    if (!swapping || !row) return
    const { offsetLeft, offsetWidth, offsetTop } = row
    const s = row.style
    s.position = 'absolute'
    s.left = `${offsetLeft}px`
    s.width = `${offsetWidth}px`
    s.margin = '0'
    s.top = `${offsetTop}px`
    const next = row.nextElementSibling
    if (next instanceof HTMLElement) s.top = `${next.offsetTop}px`
    return () => {
      s.position = ''
      s.left = ''
      s.width = ''
      s.margin = ''
      s.top = ''
    }
  }, [swapping, el])
}

export interface RibbonMotion {
  alive: boolean
  morphing: boolean
  showLive: boolean
  born: boolean
  departing: boolean
  byHand: boolean
  swapping: boolean
  gone: boolean
  rowRef: RefObject<HTMLDivElement | null>
}

export interface RibbonState {
  item: ThinkingItem
  hidden: boolean
  claim: boolean | undefined
  live: boolean | undefined
  departure: Departure | undefined
}

export function useRibbonMotion({ item, hidden, claim, live, departure }: RibbonState): RibbonMotion {
  const rowRef = useRef<HTMLDivElement>(null)
  const departing = hidden && !item.streaming && claim !== true && departure !== 'park'
  const byHand = claim === false
  const swapping = departing && departure === 'swap'
  const { morphing, showLive } = useSettleMorph(!!item.streaming, !departing)
  const born = useBornSweep(item)
  const gone = useGapClose(rowRef, departing && !swapping, byHand)
  usePinnedSwap(rowRef, swapping)
  return {
    alive: !!(live || item.streaming || showLive),
    morphing,
    showLive,
    born,
    departing,
    byHand,
    swapping,
    gone,
    rowRef
  }
}

export function ribbonClass(m: RibbonMotion, open: boolean, expandable: boolean): string {
  return (
    `act think${open ? ' open' : ''}${expandable ? '' : ' inert'}${m.alive ? ' live' : ''}` +
    `${m.morphing ? ' morphing' : ''}${m.born ? ' born' : ''}` +
    `${m.departing ? ` departing${m.byHand ? ' by-hand' : ''}${m.swapping ? ' swap' : ''}${m.gone ? ' gone' : ''}` : ''}`
  )
}
