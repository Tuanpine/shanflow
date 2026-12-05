// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { TimelinePoint } from './contract'
import { useDismiss } from '../../components/lib/overlay/useDismiss'
import { FilterField } from '../../components/lib/FilterField'
import {
  sameScope,
  scopeTargets,
  scopeValueLabel,
  type ScopeLevel,
  type TimelineScope
} from './timelineScope'

const LEVELS: { key: ScopeLevel; label: string }[] = [
  { key: 'project', label: 'Project' },
  { key: 'folder', label: 'Folder' },
  { key: 'file', label: 'File' },
  { key: 'session', label: 'Session' }
]

export function TimelineScopePicker({
  points,
  scope,
  onScope
}: {
  points: TimelinePoint[]
  scope: TimelineScope
  onScope: (scope: TimelineScope) => void
}) {
  const [open, setOpen] = useState(false)
  const [level, setLevel] = useState<ScopeLevel>(scope.kind)
  const [query, setQuery] = useState('')
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    setLevel(scope.kind)
    setQuery('')
  }, [open, scope.kind])

  useDismiss(open, wrapRef, () => setOpen(false))

  const q = query.trim().toLowerCase()
  const targets = useMemo(
    () =>
      scopeTargets(points, level).filter(
        (t) => !q || t.name.toLowerCase().includes(q) || t.sub.toLowerCase().includes(q)
      ),
    [points, level, q]
  )

  return (
    <div className={`tm-scope-wrap${open ? ' open' : ''}`} ref={wrapRef}>
      <button
        className="tm-scope"
        aria-haspopup="menu"
        aria-expanded={open}
        data-tip="Scope"
        onClick={() => setOpen((o) => !o)}
      >
        <svg className="ts-clock" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M8 5v3l2 1.5" />
          <path d="M13.7 8A5.7 5.7 0 1 1 8 2.3c2.3 0 4.2 1.3 5.1 3.2" />
          <path d="M13.5 2.5v3h-3" />
        </svg>
        <span className="ts-val">{scopeValueLabel(scope)}</span>
        <svg className="ts-caret" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4.5 6.5 8 9.5l3.5-3" />
        </svg>
      </button>
      {open && (
        <div className="tm-scope-menu" role="menu">
          <div className="ts-levels" role="tablist">
            {LEVELS.map((l) => (
              <button
                key={l.key}
                className={level === l.key ? 'on' : ''}
                role="tab"
                aria-selected={level === l.key}
                onClick={() => {
                  setLevel(l.key)
                  setQuery('')
                }}
              >
                {l.label}
              </button>
            ))}
          </div>
          {level !== 'project' && (
            <FilterField
              icon
              className="branch-search"
              value={query}
              placeholder="Filter…"
              aria-label="Filter scope targets"
              autoFocus
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          <div className="ts-list">
            {targets.map((t) => {
              const sel = sameScope(t.scope, scope)
              return (
                <button
                  key={`${t.scope.kind}:${t.name}:${t.sub}`}
                  className={`ts-opt${sel ? ' on' : ''}`}
                  role="menuitemradio"
                  aria-checked={sel}
                  onClick={() => {
                    setOpen(false)
                    onScope(t.scope)
                  }}
                >
                  <svg className="tick" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.6}>
                    <path d="M2 6.5L4.8 9 10 3.5" />
                  </svg>
                  <span className="ts-name">{t.name}</span>
                  <span className="ts-sub">{t.sub}</span>
                </button>
              )
            })}
            {targets.length === 0 && <div className="ts-empty">No matches.</div>}
          </div>
        </div>
      )}
    </div>
  )
}
