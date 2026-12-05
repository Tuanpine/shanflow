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

function listenForBreaks(el: HTMLElement, release: (reason: string) => void): () => void {
  const onWheel = (e: WheelEvent): void => {
    if (e.deltaY < 0) release('wheel')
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

  const release = (reason: string): void => {
    if (on.current) log('break', { reason })
    on.current = false
  }
  const toBottom = (el: HTMLElement): void => {
    el.scrollTop = el.scrollHeight
    floor.current = el.scrollTop
  }
  const engage = (reason: string): void => {
    log('engage', { reason })
    on.current = true
    setAtBottom(true)
    toBottom(scrollRef.current!)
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
      const el = scrollRef.current!
      if (on.current && gapToBottom(el) > PIN_DEADBAND) toBottom(el)
      frame = requestAnimationFrame(pin)
    })
    return () => cancelAnimationFrame(frame)
  }, [live])

  useEffect(() => {
    const el = scrollRef.current!
    const ro = new ResizeObserver(() => {
      if (!on.current) setAtBottom(gapToBottom(el) < FOLLOW_BREAK)
      else if (glued.current || gapToBottom(el) > PIN_DEADBAND) toBottom(el)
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
    const [top, gap] = [el.scrollTop, gapToBottom(el)]
    const up = top < seen.current
    const back = top > floor.current
    seen.current = floor.current = top
    if (gap >= FOLLOW_BREAK && up) release('scroll')
    else if (gap <= FOLLOW_REARM && back && !on.current) {
      log('rearm', { gap })
      on.current = true
    }
    setAtBottom(gap < FOLLOW_BREAK)
    return up
  }

  return { follow, atBottom, onScrollUpdate }
}
