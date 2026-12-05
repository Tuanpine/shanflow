// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { KeyboardEvent } from 'react'
import { FilterField } from '../lib/FilterField'

const FILTER_PAST = 6

export const filterHit = (query: string, name: string): boolean => name.toLowerCase().includes(query.trim().toLowerCase())

export function ListHead({ label, plural, rows, query, onQuery }: {
  label: string
  plural: string
  rows: number
  query: string
  onQuery(query: string): void
}) {
  if (rows <= FILTER_PAST) return <div className="bp-lbl">{label}</div>
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key !== 'Escape' || !query) return
    e.preventDefault()
    e.stopPropagation()
    onQuery('')
  }
  return (
    <div className="bp-find">
      <FilterField
        value={query}
        placeholder={`Filter ${plural}…`}
        aria-label={`Filter ${plural}`}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={onKeyDown}
      />
    </div>
  )
}

export function NoMatch({ noun, query }: { noun: string; query: string }) {
  return <div className="bp-empty">{`No ${noun} matches “${query.trim()}”`}</div>
}
