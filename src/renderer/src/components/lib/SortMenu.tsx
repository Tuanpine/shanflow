// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef } from 'react'
import { useStore } from '../../store'
import type { SessionSort } from '@shared/protocol'
import { useAppPopover } from './overlay/useAppPopover'
import { closeToButton, menuButtonKeys, useKeyOpened } from './menu-nav'
import { Sort, Check } from '../icons'

const OPTIONS: { value: SessionSort; label: string }[] = [
  { value: 'time', label: 'Date' },
  { value: 'alpha', label: 'Alphabetical' },
  { value: 'none', label: 'None' }
]

export function SortMenu({
  value,
  onChange
}: {
  value?: SessionSort
  onChange?: (v: SessionSort) => void
} = {}) {
  const globalSort = useStore((s) => s.sessionSort)
  const setGlobalSort = useStore((s) => s.setSessionSort)
  const sort = value ?? globalSort
  const setSort = onChange ?? setGlobalSort
  const { open, ref, toggle, close } = useAppPopover<HTMLSpanElement>()
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const markKey = useKeyOpened(open, menuRef)
  const closeBack = (): void => closeToButton(menuRef.current, btnRef.current, close)

  return (
    <span className="sort-wrap" ref={ref}>
      <button
        ref={btnRef}
        className="lbl-act"
        data-tip="Sort"
        aria-label="Sort"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation()
          markKey(e)
          toggle()
        }}
      >
        <Sort />
      </button>
      {open && (
        <div
          ref={menuRef}
          className="menu sort-menu"
          role="menu"
          aria-label="Sort"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => menuButtonKeys(e, menuRef.current!, closeBack)}
        >
          {OPTIONS.map((o) => (
            <button
              key={o.value}
              role="menuitemradio"
              aria-checked={o.value === sort}
              className={o.value === sort ? 'active' : ''}
              onClick={() => {
                setSort(o.value)
                closeBack()
              }}
            >
              <span className="sort-check">{o.value === sort && <Check />}</span>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </span>
  )
}
