// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { FilterField } from '../lib/FilterField'
import { CascadeNote, SideLbl } from './controls'
import { isComposing } from '../lib/keyboard'
import { chordLabel, keyText, platform } from '../lib/chords'
import { searchText, shortcutSections, type ShortcutSection } from './shortcutRows'
import { useStore } from '../../store'

function KeyChips({ keys }: { keys: string[] }) {
  return (
    <>
      {keys.map((k, i) => (
        <Fragment key={k}>
          {i > 0 && <span className="sc-sep">·</span>}
          <span className="kbd">{k}</span>
        </Fragment>
      ))}
    </>
  )
}

function Section({ s }: { s: ShortcutSection }) {
  return (
    <>
      <SideLbl>{s.title}</SideLbl>
      {s.rows.map((r) => (
        <div className="set-row sc-row" key={r.id}>
          <div className="info">
            <b>{r.label}</b>
          </div>
          <div className="ctl">
            <KeyChips keys={r.keys} />
          </div>
        </div>
      ))}
      {s.group === 'browser' && (
        <CascadeNote>
          On a page, {chordLabel('newInPanel')} opens a new page. {chordLabel('close')}, {chordLabel('rail.slots')}{' '}
          and {chordLabel('recent')} stay the app’s.
        </CascadeNote>
      )}
    </>
  )
}

export function ShortcutsPanel({ active }: { active: boolean }) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const request = useStore((s) => s.settingsRequest)
  const sections = useMemo(() => shortcutSections(platform(), keyText), [])
  const q = searchText(query)

  useEffect(() => {
    if (active) inputRef.current?.focus()
  }, [active, request])

  const visible = sections
    .map((s) => ({ ...s, rows: s.rows.filter((r) => r.hay.includes(q)) }))
    .filter((s) => s.rows.length > 0)

  return (
    <>
      <FilterField
        icon
        className="sc-search"
        ref={inputRef}
        onClear={() => setQuery('')}
        placeholder={`Filter by name or key, e.g. “review”, “${chordLabel('palette')}”`}
        aria-label="Filter shortcuts"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && query && !isComposing(e)) {
            e.preventDefault()
            e.stopPropagation()
            setQuery('')
          }
        }}
      />

      {visible.map((s) => (
        <Section key={s.group} s={s} />
      ))}

      {visible.length === 0 && <p className="sc-empty">No shortcuts match “{query.trim()}”.</p>}
      {!q && <CascadeNote>Shortcuts can’t be changed yet.</CascadeNote>}
    </>
  )
}
