// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../../store'
import { Check } from '../icons'
import { useDropdown } from './useDropdown'
import { usePillMenu } from './usePillMenu'
import { applyOption } from './useOptionCascade'

const label = (style: string): string => (style === 'default' ? 'Default' : style)

export function OutputStyleMenu({
  open,
  anchor,
  close
}: {
  open: boolean
  anchor: RefObject<HTMLButtonElement | null>
  close: () => void
}) {
  const current = useStore((s) => (s.activeId ? s.effectiveOptions(s.activeId).outputStyle : undefined)) ?? 'default'
  const [styles, setStyles] = useState<string[] | null>(null)
  useEffect(() => {
    setStyles(null)
    const id = useStore.getState().activeId
    if (open && id) void useStore.getState().listOutputStyles(id).then(setStyles)
  }, [open])
  const { style } = useDropdown(open, 240, anchor)
  const { menuRef, onKeyDown } = usePillMenu(open && !!style && !!styles, close, true)
  if (!open || !style || !styles) return null
  const pick = (name: string): void => {
    applyOption(useStore.getState(), { outputStyle: name })
    close()
  }
  return createPortal(
    <div
      ref={menuRef}
      className="pill-dropdown model-dropdown"
      role="menu"
      aria-label="Output style"
      style={style}
      onKeyDown={onKeyDown}
    >
      {styles.map((name) => (
        <button
          key={name}
          type="button"
          role="menuitemradio"
          aria-checked={name === current}
          className={`model-option${name === current ? ' selected' : ''}`}
          onClick={() => pick(name)}
        >
          <span className="model-name">{label(name)}</span>
          {name === current && <Check className="tick" />}
        </button>
      ))}
    </div>,
    document.body
  )
}
