// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useState, type RefObject } from 'react'

export function useClampOverflow(ref: RefObject<HTMLDivElement | null>, body: string): boolean {
  const [overflows, setOverflows] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current!
    const measure = (): void => {
      const open = !el.classList.contains('clamped')
      if (open) el.classList.add('clamped')
      const over = el.scrollHeight - el.clientHeight > 1
      if (open) el.classList.remove('clamped')
      setOverflows(over)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, body])
  return overflows
}
