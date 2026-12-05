// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useLayoutEffect, type RefObject } from 'react'

export function useToolbarFit(barRef: RefObject<HTMLDivElement | null>): void {
  const fit = useCallback((): void => {
    const bar = barRef.current
    if (!bar) return
    bar.classList.remove('tight')
    const clipped = [
      ...bar.querySelectorAll<HTMLElement>('.cm-dd .vm-cur, .lay-dd .vm-cur, .ws-dd .vm-cur')
    ].some((c) => c.scrollWidth > c.clientWidth + 1)
    const barOverflow = bar.scrollWidth > bar.clientWidth + 1
    bar.classList.toggle('tight', clipped || barOverflow)
  }, [barRef])
  useLayoutEffect(fit)
  useEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const ro = new ResizeObserver(fit)
    ro.observe(bar)
    window.addEventListener('resize', fit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [fit])
}
