// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState, type RefObject } from 'react'

export const focusLost = (): boolean => document.activeElement === null || document.activeElement === document.body

function refocus(el: HTMLElement): void {
  el.focus()
  if (document.activeElement !== el) el.parentElement?.closest<HTMLElement>('[tabindex]')?.focus()
}

export function useReturnFocus(): HTMLElement | null {
  const [opener] = useState(() => (document.activeElement instanceof HTMLElement ? document.activeElement : null))
  useEffect(
    () => () => {
      if (focusLost() && opener?.isConnected) refocus(opener)
    },
    [opener]
  )
  return opener
}

let rowToFocus: string | null = null

export function focusRowOnMount(id: string): void {
  rowToFocus = id
}

export function useRowFocus(id: string, ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (rowToFocus !== id) return
    rowToFocus = null
    ref.current?.focus()
  }, [id, ref])
}
