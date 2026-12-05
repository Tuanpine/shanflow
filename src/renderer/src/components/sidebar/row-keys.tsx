// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { KeyboardEvent } from 'react'
import { isComposing } from '../lib/keyboard'
import type { MenuPos } from './RailMenu'

const isMenuKey = (e: KeyboardEvent): boolean => e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)

export function rowKeys(on: { rename?: () => void; menu: (at: MenuPos) => void }) {
  return (e: KeyboardEvent<HTMLElement>): void => {
    if (e.target !== e.currentTarget || e.defaultPrevented || isComposing(e) || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'F2' && on.rename) on.rename()
    else if (isMenuKey(e)) {
      const r = e.currentTarget.getBoundingClientRect()
      on.menu({ x: r.left + 16, y: r.bottom - 4, fromKeyboard: true })
    } else return
    e.preventDefault()
  }
}

export function Kebab() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="8" cy="3.4" r="1.3" />
      <circle cx="8" cy="8" r="1.3" />
      <circle cx="8" cy="12.6" r="1.3" />
    </svg>
  )
}

export function RowMore({ onOpen, className = 'row-more' }: { onOpen: (at: MenuPos) => void; className?: string }) {
  return (
    <button
      type="button"
      className={className}
      tabIndex={-1}
      data-tip="More actions"
      aria-label="More actions"
      aria-haspopup="menu"
      onClick={(e) => {
        e.stopPropagation()
        const r = e.currentTarget.getBoundingClientRect()
        onOpen({ x: r.left, y: r.bottom })
      }}
    >
      <Kebab />
    </button>
  )
}
