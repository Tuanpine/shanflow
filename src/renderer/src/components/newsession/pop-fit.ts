// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'
import { docZoom } from '../../fontScale'

const EDGE = 8
const GAP = 6

export interface PopFit {
  className: string
  style?: CSSProperties
}

const SHUT: PopFit = { className: '' }

export function usePopFit(pop: RefObject<HTMLElement | null>, open: boolean): PopFit {
  const [fit, setFit] = useState<PopFit>(SHUT)
  useLayoutEffect(() => {
    if (!open) {
      setFit(SHUT)
      return
    }
    const el = pop.current!
    const r = el.getBoundingClientRect()
    const anchor = (el.offsetParent ?? el.parentElement!).getBoundingClientRect()
    const box = el.closest('.landing')?.getBoundingClientRect() ?? { top: 0, right: document.documentElement.clientWidth, bottom: document.documentElement.clientHeight }
    const z = docZoom()
    const below = box.bottom - EDGE - r.top
    const above = anchor.top - GAP * z - EDGE - box.top
    const up = r.height > below && above > below
    const room = up ? above : below
    const className = [r.right > box.right - EDGE ? 'fit-left' : '', up ? 'fit-up' : ''].join(' ').trim()
    setFit(r.height > room ? { className, style: { '--pop-cut': `${Math.ceil((r.height - room) / z)}px` } as CSSProperties } : { className })
  }, [pop, open])
  return fit
}
