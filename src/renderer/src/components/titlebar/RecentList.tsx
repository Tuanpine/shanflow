// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { rosterGlyph } from '../lib/presence'
import { StatusGlyph } from '../lib/StatusGlyph'
import { FilterField } from '../lib/FilterField'
import { isComposing } from '../lib/keyboard'
import { useReturnFocus } from '../schedules/focus'
import { useListCursor } from '../lib/useListCursor'
import { recentAge, recentTip, type RecentRow } from './recent-roster'

const stepOf = (key: string, shift: boolean): number =>
  key === 'Tab' ? (shift ? -1 : 1) : key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0

function moveTo(key: string, shift: boolean, at: number, n: number): number | undefined {
  const step = stepOf(key, shift)
  if (step) return (at + step + n) % n
  if (key === 'Home') return 0
  return key === 'End' ? n - 1 : undefined
}

const isStepTab = (e: KeyboardEvent): boolean => e.key === 'Tab' && !e.metaKey && !e.altKey

const typed = (e: KeyboardEvent): boolean => e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey

interface Props {
  rows: RecentRow[]
  now: number
  onJump: (id: string) => void
  start: string | null
}

export function RecentList({ rows, now, onJump, start }: Props) {
  const listRef = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const [text, setText] = useState<string | null>(null)
  const q = text?.trim().toLowerCase() ?? ''
  const shown = q ? rows.filter((r) => r.title.toLowerCase().includes(q)) : rows
  const cursor = useListCursor(
    shown.map((r) => r.id),
    rows.some((r) => r.id === start) ? start : null
  )
  const sel = cursor.index
  useReturnFocus()
  useEffect(() => listRef.current?.querySelectorAll<HTMLElement>('[role="option"]')[sel]?.focus(), [])

  const focusRow = (i: number): void => listRef.current?.querySelectorAll<HTMLElement>('[role="option"]')[i]?.focus()
  const write = (v: string): void => {
    setText(v)
    cursor.select(null)
  }
  const find = (key: string): void => {
    flushSync(() => write((text ?? '') + key))
    const f = field.current!
    f.focus()
    f.setSelectionRange(f.value.length, f.value.length)
  }
  const closeFind = (): void => {
    flushSync(() => setText(null))
    focusRow(0)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (isComposing(e)) return
    if (typed(e)) {
      e.preventDefault()
      return find(e.key)
    }
    if (!isStepTab(e) && (e.metaKey || e.ctrlKey || e.altKey)) return
    if (e.key === 'ArrowUp' && sel === 0 && text != null) {
      e.preventDefault()
      return field.current?.focus()
    }
    const row = e.key === 'Enter' ? shown[sel] : undefined
    const to = moveTo(e.key, e.shiftKey, sel, shown.length)
    if (!row && to === undefined) return
    e.preventDefault()
    if (row) onJump(row.id)
    else if (to !== undefined) focusRow(to)
  }
  const fieldKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (isComposing(e) || !(isStepTab(e) || ['Escape', 'Enter', 'ArrowDown'].includes(e.key))) return
    e.preventDefault()
    e.stopPropagation()
    const row = shown[sel]
    if (e.key === 'Escape') return closeFind()
    if (e.key === 'ArrowDown') return focusRow(sel)
    if (e.key === 'Tab') return cursor.to(moveTo('Tab', e.shiftKey, sel, Math.max(1, shown.length))!)
    if (row) onJump(row.id)
  }

  return (
    <div className="roster">
      {text == null ? (
        <div className="group-lbl">Recent</div>
      ) : (
        <FilterField
          icon
          className="side-find r-find"
          ref={field}
          onClear={closeFind}
          placeholder="Filter sessions…"
          aria-label="Filter sessions"
          value={text}
          onChange={(e) => write(e.target.value)}
          onKeyDown={fieldKey}
          onBlur={() => !text.trim() && setText(null)}
        />
      )}
      <div className="r-list" role="listbox" aria-label="Recent sessions" ref={listRef} onKeyDown={onKeyDown}>
        {shown.map((r, i) => (
          <button
            key={r.id}
            className="r-row"
            role="option"
            aria-selected={i === sel}
            tabIndex={i === sel ? 0 : -1}
            data-tip={recentTip(r)}
            onFocus={() => cursor.select(r.id)}
            onClick={() => onJump(r.id)}
          >
            <StatusGlyph glyph={rosterGlyph(r.status, r.unseen, r.offline)} />
            <b>{r.title}</b>
            <span className="for num">{recentAge(r.since, now)}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 && <div className="side-none">No sessions match.</div>}
    </div>
  )
}
