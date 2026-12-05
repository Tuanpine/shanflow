// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { KeyboardEvent, MouseEvent } from 'react'

export type ActivateEvent = MouseEvent | KeyboardEvent

export function activateProps(onActivate: (e: ActivateEvent) => void, role: 'link' | 'button' = 'link') {
  return {
    role,
    tabIndex: 0,
    onMouseDown: (e: MouseEvent) => e.preventDefault(),
    onClick: (e: MouseEvent) => {
      e.stopPropagation()
      onActivate(e)
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      e.stopPropagation()
      onActivate(e)
    }
  }
}
