// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'

export const NARROW_READER = 560

export function useNarrow(): [(el: HTMLElement | null) => void, boolean, HTMLElement | null] {
  const [el, setEl] = useState<HTMLElement | null>(null)
  const [narrow, setNarrow] = useState(false)
  useEffect(() => {
    if (!el) return
    const measure = (): void => {
      const w = el.clientWidth
      setNarrow(w > 0 && w < NARROW_READER)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [setEl, narrow, el]
}
