// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { PrParticipant } from '@shared/protocol'
import { useDismiss } from '../components/lib/overlay/useDismiss'
import { FilterField } from '../components/lib/FilterField'

function initials(source: string): string {
  const [first, second] = source.trim().split(/[\s\-_.]+/).filter(Boolean)
  const mono = first && second ? first.charAt(0) + second.charAt(0) : source.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2)
  return mono.toUpperCase() || '?'
}

const PlusGlyph = (): React.JSX.Element => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
    <path d="M6 2v8M2 6h8" />
  </svg>
)
const CheckGlyph = (): React.JSX.Element => (
  <svg className="pf-pcheck" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.6}>
    <path d="M2 6.5L4.8 9 10 3.5" />
  </svg>
)

export function PrPeoplePicker({
  label,
  noun,
  participants,
  selected,
  onToggle
}: {
  label: string
  noun: string
  participants: PrParticipant[] | null
  selected: string[]
  onToggle: (login: string) => void
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useDismiss(open, wrapRef, () => setOpen(false))
  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const q = query.trim().toLowerCase()
  const hits = (participants ?? []).filter(
    (p) => p.login.toLowerCase().includes(q) || (p.name?.toLowerCase().includes(q) ?? false)
  )
  const monogramFor = (login: string): string => {
    const p = participants?.find((x) => x.login === login)
    return initials(p?.name ?? login)
  }

  return (
    <>
      <div className="pf-lbl">{label}</div>
      <div className="pf-people">
        {selected.map((login) => (
          <span className="pf-person" key={login}>
            <span className="pf-av">{monogramFor(login)}</span>
            {login}
            <button
              type="button"
              className="pf-person-x"
              data-tip="Remove"
              aria-label={`Remove ${login}`}
              onClick={() => onToggle(login)}
            >
              ×
            </button>
          </span>
        ))}
        <div className="pf-add-wrap" ref={wrapRef}>
          <button
            type="button"
            className="pf-add"
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <PlusGlyph />
            Add
          </button>
          {open && (
            <div className="branch-menu pf-people-menu" role="menu" aria-label={`Add ${noun === 'assignee' ? 'an' : 'a'} ${noun}`}>
              <FilterField
                icon
                className="branch-search"
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a person…"
                aria-label="Find a person"
              />
              <div className="branch-list">
                {participants == null ? (
                  <div className="b-empty">Loading people…</div>
                ) : hits.length === 0 ? (
                  <div className="b-empty">
                    {participants.length === 0 ? 'No collaborators found.' : 'No one matches.'}
                  </div>
                ) : (
                  hits.map((p) => {
                    const on = selected.includes(p.login)
                    return (
                      <button
                        key={p.login}
                        className={`pf-prow${on ? ' on' : ''}`}
                        role="menuitemcheckbox"
                        aria-checked={on}
                        onClick={() => onToggle(p.login)}
                      >
                        <CheckGlyph />
                        <span className="pf-av">{initials(p.name ?? p.login)}</span>
                        <span className="pf-nm">{p.login}</span>
                        {p.name && <span className="meta">{p.name}</span>}
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
