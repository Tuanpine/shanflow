// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { UsageFilters } from '@shared/protocol'

export const WINDOW_LABEL: Record<NonNullable<UsageFilters['window']>, string> = {
  all: 'All time',
  '30d': 'Last 30 days',
  '7d': 'Last 7 days',
  '1d': 'Today'
}

export function FilterMenu(props: {
  icon: React.JSX.Element
  current: string
  heading: string
  headingSub?: string
  title?: string
  options: { key: string; label: string; active: boolean }[]
  onPick: (key: string) => void
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <div className="df-group">
      <button className="df-pill" data-tip={props.title} onClick={() => setOpen((o) => !o)}>
        {props.icon}
        <span>{props.current}</span>
        <svg className="cv" fill="none" stroke="currentColor" strokeWidth={2.4} viewBox="0 0 24 24">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div className={`df-menu${open ? ' show' : ''}`}>
        <div className="df-menu-h">
          {props.heading}
          {props.headingSub && <span className="df-menu-sub">{props.headingSub}</span>}
        </div>
        {props.options.map((o) => (
          <button
            key={o.key}
            className={`df-opt${o.active ? ' active' : ''}`}
            onClick={() => {
              props.onPick(o.key)
              setOpen(false)
            }}
          >
            {o.label}
            <svg className="ck" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
              <path d="M5 13l4 4L19 7" />
            </svg>
          </button>
        ))}
      </div>
    </div>
  )
}
