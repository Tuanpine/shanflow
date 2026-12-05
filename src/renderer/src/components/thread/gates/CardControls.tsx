// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { AgentEngine, PermissionMode } from '@shared/protocol'
import { SmallChevron } from '../../icons'
import { MODES, shownMode } from '../../composer/mode-options'

export function modeWord(engine: AgentEngine, mode: PermissionMode): string {
  const shown = shownMode(engine, mode)
  return MODES.find((m) => m.value === shown)?.short ?? shown
}

export function Choice({
  on,
  box,
  disabled,
  title,
  onPick,
  children
}: {
  on: boolean
  box?: boolean | undefined
  disabled?: boolean | undefined
  title?: string | undefined
  onPick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role={box ? 'checkbox' : 'radio'}
      aria-checked={on}
      className={on ? 'dc-ch on' : 'dc-ch'}
      disabled={disabled}
      data-tip={title}
      onClick={on && !box ? undefined : onPick}
    >
      <span className={box ? 'cb' : 'rd'} />
      {children}
    </button>
  )
}

export function Pick({
  label,
  value,
  options,
  title,
  onPick
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  title?: string | undefined
  onPick: (value: string) => void
}) {
  return (
    <span className="dc-pick" data-tip={title}>
      <select aria-label={label} value={value} onChange={(e) => onPick(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <SmallChevron />
    </span>
  )
}
