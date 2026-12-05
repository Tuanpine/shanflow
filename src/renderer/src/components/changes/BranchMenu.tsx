// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { BranchInfo } from '@shared/protocol'
import { FilterField } from '../lib/FilterField'

export function tipAgo(ts: number): string {
  const m = Math.floor((Date.now() - ts) / 60000)
  if (m < 1) return 'now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

const Tick = (): React.JSX.Element => (
  <svg className="tick" viewBox="0 0 12 12" fill="none" strokeWidth={1.6} stroke="currentColor">
    <path d="M2 6.5L4.8 9 10 3.5" />
  </svg>
)

export function BranchMenu({
  branches,
  selected,
  onPick,
  className
}: {
  branches: BranchInfo[] | null
  selected: string | null
  onPick: (name: string) => void
  className?: string
}): React.JSX.Element {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => inputRef.current?.focus(), [])

  const q = query.trim().toLowerCase()
  const hits = (branches ?? []).filter((b) => b.name.toLowerCase().includes(q))

  return (
    <div className={`branch-menu${className ? ` ${className}` : ''}`} role="menu">
      <FilterField
        icon
        className="branch-search"
        ref={inputRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find a branch…"
        aria-label="Find a branch"
      />
      <div className="branch-list">
        {branches == null ? (
          <div className="b-empty">Loading branches…</div>
        ) : hits.length === 0 ? (
          <div className="b-empty">No branches match.</div>
        ) : (
          hits.map((b) => (
            <button
              key={b.name}
              className={`brow${selected === b.name ? ' on' : ''}`}
              role="menuitem"
              onClick={() => onPick(b.name)}
            >
              <Tick />
              {b.name}
              <span className="meta">{b.isDefault ? 'default' : tipAgo(b.lastCommitAt)}</span>
            </button>
          ))
        )}
      </div>
    </div>
  )
}
