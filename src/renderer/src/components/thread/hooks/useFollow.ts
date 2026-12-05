// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { isFieldTarget } from '../../lib/keyboard'
import { trace } from '../../lib/trace'
import { usePlacement } from './rise'

const log = trace('follow')

const FOLLOW_BREAK = 80
const FOLLOW_REARM = 8
const PIN_DEADBAND = 4

const gapToBottom = (el: HTMLElement): number => el.scrollHeight - el.scrollTop - el.clientHeight

const scrollsUp = (e: KeyboardEvent): boolean =>
  e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'Home' || (e.key === ' ' && e.shiftKey)

function innerScrollsUp(t: Element, thread: Element): boolean {
  for (let el: Element | null = t; el && el !== thread; el = el.parentElement) {
    if (el.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true
  }
  return false
}

function shrinkMark(): (el: HTMLElement) => boolean {
  let height = 0
  return (el) => {
    const shrank = el.scrollHeight < height
    height = el.scrollHeight
    return shrank
  }
}

function listenForBreaks(el: HTMLElement, release: (reason: string) => void): () => void {
  const onWheel = (e: WheelEvent): void => {
    if (e.deltaY < 0 && !innerScrollsUp(e.target as Element, el)) release('wheel')
  }
  const onClick = (e: MouseEvent): void => {
    if ((e.target as Element).closest('.act-h.expandable, .tf-toggle')) release('expand')
  }
  const onKey = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || !scrollsUp(e) || isFieldTarget(e.target)) return
    if (el.contains(e.target as Node)) release('key')
  }
  el.addEventListener('wheel', onWheel, { passive: true })
  el.addEventListener('click', onClick, { passive: true })
  document.addEventListener('keydown', onKey)
  return () => {
    el.removeEventListener('wheel', onWheel)
    el.removeEventListener('click', onClick)
    document.removeEventListener('keydown', onKey)
  }
}

export interface Follow {
  following(): boolean
  release(reason: string): void
  engage(reason: string): void
  revealElement(el: Element, how?: ScrollIntoViewOptions): void
}

export function useFollow(
  scrollRef: RefObject<HTMLDivElement | null>,
  colRef: RefObject<HTMLDivElement | null>,
  sessionId: string,
  live: boolean
) {
  const [atBottom, setAtBottom] = useState(true)
  const on = useRef(true)
  const glued = useRef(true)
  const seen = useRef(0)
  const floor = useRef(0)
  const [shrank] = useState(shrinkMark)

  const release = (reason: string): void => {
    if (on.current) log('break', { reason })
    on.current = false
  }
  const toBottom = (el: HTMLElement): void => {
    el.scrollTop = el.scrollHeight
    floor.current = el.scrollTop
    shrank(el)
  }
  const engage = (reason: string): void => {
    log('engage', { reason })
    on.current = true
    setAtBottom(true)
    toBottom(scrollRef.current!)
  }
  const rearm = (gap: number, by: string): void => {
    log('rearm', { gap, by })
    on.current = true
    setAtBottom(true)
  }
  const follow: Follow = {
    following: () => on.current,
    release,
    engage,
    revealElement: (el, how = { block: 'start' }) => {
      release('reveal')
      el.scrollIntoView(how)
    }
  }

  useLayoutEffect(() => {
    seen.current = 0
    engage('session')
  }, [sessionId])
  usePlacement(sessionId, {
    el: () => scrollRef.current!,
    col: () => colRef.current!,
    seen: () => floor.current,
    following: () => on.current,
    snap: () => engage('snap'),
    pin: () => toBottom(scrollRef.current!)
  })

  useEffect(() => {
    glued.current = !live
    if (!live) return
    let frame = requestAnimationFrame(function pin() {
      if (on.current && gapToBottom(scrollRef.current!) > PIN_DEADBAND) toBottom(scrollRef.current!)
      frame = requestAnimationFrame(pin)
    })
    return () => cancelAnimationFrame(frame)
  }, [live])

  useEffect(() => {
    const el = scrollRef.current!
    const ro = new ResizeObserver(() => {
      const gap = gapToBottom(el)
      if (shrank(el) && gap <= FOLLOW_REARM && !on.current) rearm(gap, 'shrink')
      else if (!on.current) return setAtBottom(gap < FOLLOW_BREAK)
      seen.current = Math.min(seen.current, el.scrollTop)
      if (glued.current || gap > PIN_DEADBAND) toBottom(el)
    })
    ro.observe(colRef.current!)
    ro.observe(el)
    const unlisten = listenForBreaks(el, release)
    return () => {
      ro.disconnect()
      unlisten()
    }
  }, [])

  const onScrollUpdate = (): boolean => {
    const el = scrollRef.current!
    const [top, gap, fell] = [el.scrollTop, gapToBottom(el), shrank(el)]
    const up = top < seen.current
    const back = top > floor.current
    seen.current = floor.current = top
    if (gap >= FOLLOW_BREAK && up) release('scroll')
    else if (gap <= FOLLOW_REARM && (back || fell) && !on.current) rearm(gap, 'scroll')
    setAtBottom(gap < FOLLOW_BREAK)
    return up
  }

  return { follow, atBottom, onScrollUpdate }
}
