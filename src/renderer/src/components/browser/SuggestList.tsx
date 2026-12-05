// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef, useState } from 'react'
import { addressText } from './address'
import { CloseGlyph, GlobeGlyph, SearchGlyph } from './menu/menuIcons'
import { highlight, looksLikeAddress, type SuggestRow, type VisitedPage } from './suggest'
import { ownKeyTip } from '../lib/keyHint'

const WIDE = 320

export interface SuggestListProps {
  field: HTMLInputElement
  typed: string
  rows: SuggestRow[]
  sel: number
  onRemove: ((page: VisitedPage) => void) | null
  onOpen: (row: SuggestRow) => void
}

export function SuggestList(props: SuggestListProps): React.JSX.Element {
  const { field, typed, rows, sel, onRemove, onOpen } = props
  const ref = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<React.CSSProperties>({ visibility: 'hidden' })
  useLayoutEffect(() => {
    const row = ref.current!.parentElement!.getBoundingClientRect()
    const f = field.getBoundingClientRect()
    const wide = f.width >= WIDE
    setPlace({ top: f.bottom - row.top + 4, left: wide ? f.left - row.left : 8, right: wide ? row.right - f.right : 8 })
  }, [field])
  return (
    <div ref={ref} className="bw-sug" role="listbox" aria-label="Suggestions" style={place} onMouseDown={(e) => e.preventDefault()}>
      {rows.map((row, k) => (
        <div key={row.kind === 'typed' ? '' : row.page.url} className={`sg${k === sel ? ' sel' : ''}`} role="option" aria-selected={k === sel} onClick={() => onOpen(row)}>
          {row.kind === 'typed' ? <TypedRow typed={typed} /> : <PageRow page={row.page} typed={typed} onRemove={onRemove} />}
        </div>
      ))}
    </div>
  )
}

function TypedRow({ typed }: { typed: string }): React.JSX.Element {
  const address = looksLikeAddress(typed)
  return (
    <>
      <span className="gi">{address ? <GlobeGlyph /> : <SearchGlyph />}</span>
      <span className="t">{typed}</span>
      <span className="do">{address ? 'Open' : 'Search Google'}</span>
    </>
  )
}

function PageRow(props: { page: VisitedPage; typed: string; onRemove: ((page: VisitedPage) => void) | null }): React.JSX.Element {
  const { page, typed, onRemove } = props
  const address = addressText(page.url)
  const title = page.title || address
  return (
    <>
      <span className="gi">
        <GlobeGlyph />
      </span>
      <span className={address === title ? 't solo' : 't'} data-tip={`${title}\n${address}`}>
        <Marked text={title} typed={typed} />
      </span>
      <span className="a">{address !== title && <Marked text={address} typed={typed} />}</span>
      {onRemove && (
        <button
          className="x"
          data-tip="Remove"
          {...ownKeyTip({ key: 'Backspace', shift: true })}
          aria-label="Remove from History"
          onClick={(e) => {
            e.stopPropagation()
            onRemove(page)
          }}
        >
          <CloseGlyph />
        </button>
      )}
    </>
  )
}

function Marked({ text, typed }: { text: string; typed: string }): React.JSX.Element {
  const [before, hit, after] = highlight(text, typed)
  return (
    <>
      {before}
      {hit && <b>{hit}</b>}
      {after}
    </>
  )
}
