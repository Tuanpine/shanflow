// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import { Trash2 } from '../../icons'

export function ItemHead({ children, buttons }: { children: ReactNode; buttons: ReactNode }): React.JSX.Element {
  return (
    <div className="item-head">
      {children}
      <span className="ih-acts">{buttons}</span>
    </div>
  )
}

export function HeadButton({
  label,
  keyHint,
  tip,
  last,
  disabled,
  onClick,
  children
}: {
  label: string
  keyHint?: string | undefined
  tip?: string | null | undefined
  last?: boolean | undefined
  disabled?: boolean | undefined
  onClick: () => void
  children: ReactNode
}): React.JSX.Element {
  return (
    <button
      className="ih-btn"
      aria-label={label}
      data-tip={tip ?? label}
      data-key={keyHint}
      data-tip-end={last || undefined}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

const mark = (d: ReactNode): React.JSX.Element => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
)

export const HEAD_MARK = {
  stop: mark(<rect x="4.5" y="4.5" width="7" height="7" rx="1.2" fill="currentColor" stroke="none" />),
  play: mark(<path d="M5 3.5v9l7.5-4.5z" />),
  restart: mark(
    <>
      <path d="M13 8a5 5 0 1 1-1.6-3.7" />
      <path d="M13 2.8v3h-3" />
    </>
  ),
  edit: mark(<path d="M10.8 2.8l2.4 2.4L5.6 12.8 2.8 13.2l.4-2.8z" />),
  trash: <Trash2 sw={1.5} />
}
