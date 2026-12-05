// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef } from 'react'
import { useStore } from '../../../store'
import { prefersReducedMotion } from '../../lib/reducedMotion'

export function laidOut(col: HTMLElement, itemId: string): HTMLElement | null {
  const message = col.querySelector<HTMLElement>(`[data-turn-id="${CSS.escape(itemId)}"]`)
  message?.style.setProperty('content-visibility', 'visible')
  return message
}

interface RiseFrom {
  top: number
  holdBand: boolean
}

export function riseInto(el: HTMLElement, col: HTMLElement, message: HTMLElement | null, from: RiseFrom): () => void {
  const distance = Math.min(el.scrollTop - from.top, el.clientHeight)
  const root = getComputedStyle(document.documentElement)
  const timing = { duration: parseFloat(root.getPropertyValue('--t-slow')), easing: root.getPropertyValue('--ease') }
  const fade = message?.animate([{ opacity: 0 }, { opacity: 1 }], timing)
  const slide =
    distance > 0
      ? col.firstElementChild!.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], timing)
      : undefined
  const settle = (): void => {
    col.classList.remove('rising', 'hold-band')
    message?.style.removeProperty('content-visibility')
  }
  const moving = slide ?? fade
  if (slide) col.classList.add('rising')
  if (from.holdBand && moving) col.classList.add('hold-band')
  moving?.finished.then(settle).catch(() => {})
  return () => {
    slide?.cancel()
    fade?.cancel()
    settle()
  }
}

export interface PlacementPorts {
  el(): HTMLElement
  col(): HTMLElement
  seen(): number
  following(): boolean
  snap(): void
  pin(): void
}

export function usePlacement(sessionId: string, ports: PlacementPorts): void {
  const snaps = useStore((s) => s.snapRequests[sessionId] ?? 0)
  const rise = useStore((s) => s.rises[sessionId])
  const last = useRef({ sid: sessionId, snaps, rise: rise?.n ?? 0 })
  useLayoutEffect(() => {
    const was = last.current
    last.current = { sid: sessionId, snaps, rise: rise?.n ?? 0 }
    const snapped = !!snaps && snaps !== was.snaps
    const rising = !!rise && was.sid === sessionId && rise.n > was.rise && (snapped || ports.following())
    const before = ports.seen()
    const message = rising && !prefersReducedMotion() ? laidOut(ports.col(), rise.id) : undefined
    if (snapped) ports.snap()
    else if (rising) ports.pin()
    return message === undefined
      ? undefined
      : riseInto(ports.el(), ports.col(), message, { top: before, holdBand: snapped })
  }, [snaps, rise])
}
