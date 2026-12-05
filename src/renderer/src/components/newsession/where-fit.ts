// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, type RefObject } from 'react'

export function useWhereFit(row: RefObject<HTMLDivElement | null>): void {
  useLayoutEffect(() => {
    const el = row.current!
    const fit = (): void => {
      const name = el.querySelector<HTMLElement>('.pp-name')!
      el.classList.remove('wrapped')
      if ([el, name].some((x) => x.scrollWidth > x.clientWidth)) el.classList.add('wrapped')
    }
    const ro = new ResizeObserver(fit)
    const watch = (): void => {
      ro.disconnect()
      for (const x of [el, ...el.children]) ro.observe(x)
    }
    const mo = new MutationObserver(watch)
    mo.observe(el, { childList: true })
    watch()
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [row])
}
