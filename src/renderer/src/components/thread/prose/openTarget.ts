// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { KeyboardEvent, MouseEvent } from 'react'
import { fullWindowTip, keyTip } from '../../lib/chords'

type OpenEvent = { metaKey: boolean; ctrlKey: boolean }

export function openTargetProps(what: string, open: (e: OpenEvent) => void) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': `Open ${what}`,
    'data-tip': fullWindowTip(what),
    ...keyTip('linkOpen'),
    onMouseUp: (e: MouseEvent<HTMLElement | SVGElement>) => (e.currentTarget as HTMLElement).blur(),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      e.stopPropagation()
      open(e)
    }
  } as const
}
