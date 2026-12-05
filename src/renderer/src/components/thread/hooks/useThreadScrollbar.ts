// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, type RefObject } from 'react'

const IDLE_MS = 800
const BAR_PX = 6
const SCROLL_KEYS = new Set(['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' '])
const EDITABLE = 'textarea, input, [contenteditable]'

function scrollsItself(t: Element, main: Element): boolean {
  if (t.closest(EDITABLE)) return true
  for (let el: Element | null = t; el && el !== main; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el)
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight) return true
  }
  return false
}

export function useThreadScrollbar(
  scrollRef: RefObject<HTMLDivElement | null>,
  onMarginWheel: (deltaY: number) => void
): void {
  useEffect(() => {
    const el = scrollRef.current!
    const main = el.parentElement!
    let idle = 0
    let active = false
    let onBar = false
    let dragging = false
    const paint = (): void => {
      const bar = onBar || dragging ? 'hot' : active ? 'on' : undefined
      if (bar) el.dataset.bar = bar
      else delete el.dataset.bar
    }
    const wake = (): void => {
      active = true
      paint()
      clearTimeout(idle)
      idle = window.setTimeout(() => {
        active = false
        paint()
      }, IDLE_MS)
    }
    const onWheel = (e: WheelEvent): void => {
      const t = e.target as Element
      if (el.contains(t)) return wake()
      const r = el.getBoundingClientRect()
      if ((e.clientX >= r.left && e.clientX <= r.right) || scrollsItself(t, main)) return
      wake()
      el.scrollBy(0, e.deltaY)
      onMarginWheel(e.deltaY)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (SCROLL_KEYS.has(e.key) && !(e.target as Element).closest?.(EDITABLE)) wake()
    }
    const setBar = (on: boolean): void => {
      if (on === onBar) return
      onBar = on
      wake()
    }
    const onMove = (e: PointerEvent): void => setBar(e.clientX >= el.getBoundingClientRect().right - BAR_PX - 4)
    const onLeave = (): void => setBar(false)
    const onDown = (): void => {
      dragging = onBar
    }
    const onUp = (): void => {
      if (!dragging) return
      dragging = false
      wake()
    }
    main.addEventListener('wheel', onWheel, { passive: true })
    document.addEventListener('keydown', onKey)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    return () => {
      clearTimeout(idle)
      main.removeEventListener('wheel', onWheel)
      document.removeEventListener('keydown', onKey)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
    }
  }, [])
}
