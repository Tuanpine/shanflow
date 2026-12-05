// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import { SubGlyph } from './menuIcons'

export function Flyout(props: {
  label: string
  right?: string
  list?: boolean
  held?: string | null
  children: React.ReactNode
}): React.JSX.Element {
  const { label, right, list, held, children } = props
  const [open, setOpen] = useState(false)
  const off = !!held
  return (
    <div
      className={`mi sub${open ? ' open' : ''}`}
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-disabled={off || undefined}
      data-tip={held ?? undefined}
      onMouseEnter={() => !off && setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onClick={() => !off && setOpen(true)}
    >
      {label}
      {right && <span className="r">{right}</span>}
      <span className="r chev">
        <SubGlyph />
      </span>
      {open && (
        <div className={`fly${list ? ' list' : ''}`} role="menu" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  )
}

export function MenuItem(props: {
  label: string
  keys?: string
  held?: string | null
  off?: boolean
  onClick: () => void
}): React.JSX.Element {
  const { label, keys, held, off, onClick } = props
  const disabled = !!held || off === true
  return (
    <button className="mi" role="menuitem" aria-disabled={disabled || undefined} data-tip={held ?? undefined} onClick={disabled ? undefined : onClick}>
      {label}
      {keys && <span className="r">{keys}</span>}
    </button>
  )
}
