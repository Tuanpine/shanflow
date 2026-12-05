// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useRef, useState } from 'react'
import { useDismiss, type DismissOptions } from './useDismiss'

export interface PopoverState<E extends HTMLElement = HTMLDivElement> {
  open: boolean
  ref: React.RefObject<E | null>
  toggle: () => void
  close: () => void
  setOpen: React.Dispatch<React.SetStateAction<boolean>>
}

export function usePopover<E extends HTMLElement = HTMLDivElement>(
  options?: DismissOptions
): PopoverState<E> {
  const [open, setOpen] = useState(false)
  const ref = useRef<E>(null)
  const close = useCallback(() => setOpen(false), [])
  const toggle = useCallback(() => setOpen((o) => !o), [])
  useDismiss(open, ref, close, options)
  return { open, ref, toggle, close, setOpen }
}
