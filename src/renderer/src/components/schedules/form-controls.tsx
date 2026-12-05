// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import { ChevMark } from './marks'

export interface Option<T extends string> {
  value: T
  label: ReactNode
  title?: string | undefined
  disabled?: boolean | undefined
}

export function Seg<T extends string>({
  label,
  value,
  options,
  onPick
}: {
  label: string
  value: T | null
  options: readonly Option<T>[]
  onPick: (value: T) => void
}) {
  return (
    <span className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? 'on' : undefined}
          data-tip={o.title}
          disabled={o.disabled}
          onClick={() => o.value !== value && onPick(o.value)}
        >
          {o.label}
        </button>
      ))}
    </span>
  )
}

export function Pick({
  label,
  value,
  options,
  onPick,
  title
}: {
  label: string
  value: string
  options: readonly { value: string; label: string }[]
  onPick: (value: string) => void
  title?: string | undefined
}) {
  return (
    <span className="pick sel" data-tip={title}>
      <select aria-label={label} value={value} onChange={(e) => onPick(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevMark />
    </span>
  )
}
