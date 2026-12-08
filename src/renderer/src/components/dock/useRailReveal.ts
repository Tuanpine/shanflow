// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../../store'

const DWELL_MS = 200
const GRACE_MS = 400
const SCROLL_QUIET_MS = 500

type RailHandlers = Pick<React.HTMLAttributes<HTMLElement>, 'onFocus' | 'onBlur' | 'onKeyDown'>

export interface RailReveal {
  out: boolean
  railRef: React.RefObject<HTMLElement | null>
  rail: RailHandlers
  release: () => void
}

interface Hold {
  show: () => void
  arm: () => void
  disarm: () => void
}

const engaged = (rail: HTMLElement | null): boolean =>
  !!rail &&
  (rail.matches(':hover') || !!rail.querySelector(':focus-visible') || !!document.querySelector('.prail-menu'))

function inArea(e: PointerEvent, rail: HTMLElement): boolean {
  const scroller = document.querySelector('.main .thread')
  const edge = scroller ? scroller.getBoundingClientRect().right : window.innerWidth - rail.offsetWidth
  return e.clientX > edge && e.clientY >= rail.getBoundingClientRect().top
}

function useRevealArea(away: boolean, out: boolean, railRef: React.RefObject<HTMLElement | null>, hold: Hold) {
  const t = useRef({ dwell: 0, wheel: -Infinity })
  useEffect(() => {
    if (!away) return
    const cancel = (): void => {
      clearTimeout(t.current.dwell)
      t.current.dwell = 0
    }
    const moved = (e: PointerEvent): void => {
      const rail = railRef.current!
      const area = inArea(e, rail)
      if (area || rail.contains(e.target as Node)) hold.disarm()
      else if (out) hold.arm()
      if (!area) return cancel()
      if (out || t.current.dwell || e.buttons || performance.now() - t.current.wheel < SCROLL_QUIET_MS) return
      t.current.dwell = window.setTimeout(() => {
        t.current.dwell = 0
        hold.show()
      }, DWELL_MS)
    }
    const wheeled = (): void => {
      t.current.wheel = performance.now()
      cancel()
    }
    const left = (): void => {
      cancel()
      if (out) hold.arm()
    }
    const root = document.documentElement
    document.addEventListener('pointermove', moved, { passive: true })
    document.addEventListener('pointerdown', cancel, true)
    document.addEventListener('wheel', wheeled, { passive: true, capture: true })
    root.addEventListener('pointerleave', left)
    return () => {
      document.removeEventListener('pointermove', moved)
      document.removeEventListener('pointerdown', cancel, true)
      document.removeEventListener('wheel', wheeled, true)
      root.removeEventListener('pointerleave', left)
      cancel()
    }
  }, [away, out])
}

export function useRailReveal(away: boolean, peek = false, guide = false): RailReveal {
  const railRef = useRef<HTMLElement>(null)
  const [out, setOut] = useState(false)
  const kept = useStore((s) => s.railKept)
  const grace = useRef(0)
  const back = useRef<HTMLElement | null>(null)

  const putAway = (): void => {
    if (!engaged(railRef.current) && !useStore.getState().railKept) setOut(false)
  }
  const disarm = (): void => {
    clearTimeout(grace.current)
    grace.current = 0
  }
  const arm = (): void => {
    if (grace.current) return
    grace.current = window.setTimeout(() => {
      grace.current = 0
      putAway()
    }, GRACE_MS)
  }
  const show = (): void => {
    disarm()
    setOut(true)
  }
  useRevealArea(away, out, railRef, { show, arm, disarm })

  useLayoutEffect(() => {
    if (away) setOut(engaged(railRef.current) || !!grace.current)
    else if (useStore.getState().railKept) useStore.getState().keepRail(false)
  }, [away])

  useLayoutEffect(() => {
    if (away && !kept) setOut(engaged(railRef.current))
  }, [kept])

  useLayoutEffect(() => {
    if (away && !peek) setOut((o) => o || engaged(railRef.current))
  }, [peek])

  const guided = useRef(false)
  useLayoutEffect(() => {
    const ended = guided.current && !guide
    guided.current = guide
    if (!ended || !away) return
    setOut(true)
    if (!engaged(railRef.current)) arm()
  }, [guide])

  useEffect(() => () => clearTimeout(grace.current), [])

  const own = (e: React.SyntheticEvent): boolean => e.currentTarget.contains(e.target as Node)
  const rail: RailHandlers = {
    onFocus: (e) => {
      if (!away || !own(e) || !e.target.matches(':focus-visible')) return
      if (!e.currentTarget.contains(e.relatedTarget)) back.current = e.relatedTarget as HTMLElement | null
      show()
    },
    onBlur: (e) => {
      if (own(e) && !(e.relatedTarget as Element | null)?.closest('.prail-menu')) setTimeout(putAway)
    },
    onKeyDown: (e) => {
      if (!away || !own(e) || !(out || kept) || e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      useStore.getState().keepRail(false)
      setOut(false)
      if (back.current?.isConnected) back.current.focus()
      else (document.activeElement as HTMLElement | null)?.blur()
    }
  }
  return { out: out || kept || (away && (peek || guide)), railRef, rail, release: arm }
}
