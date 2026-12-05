// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, type KeyboardEvent } from 'react'
import { useStore } from '../../store'
import type { Aside } from '../../store/types'
import { byActivity, inFlight, waitingLookup } from '../../store/aside-model'
import { dayLabel, timeLabel } from '../browser/menu/when'
import { keyText } from '../lib/chords'
import { StatusGlyph } from '../lib/StatusGlyph'
import { AsideName } from './AsideName'

function byDay(list: Aside[], now: number): { label: string; asides: Aside[] }[] {
  const groups: { label: string; asides: Aside[] }[] = []
  for (const a of byActivity(list)) {
    const label = dayLabel(a.lastAskedAt, now)
    if (groups.at(-1)?.label === label) groups.at(-1)!.asides.push(a)
    else groups.push({ label, asides: [a] })
  }
  return groups
}

function RowState({ aside }: { aside: Aside }) {
  if (waitingLookup(aside))
    return (
      <span className="sg" data-tip="Waiting on you">
        <StatusGlyph glyph="perm" />
      </span>
    )
  if (inFlight(aside))
    return (
      <span className="sg" data-tip="Answering">
        <StatusGlyph glyph="run" />
      </span>
    )
  return <span className="when">{timeLabel(aside.lastAskedAt)}</span>
}

function focusNeighbour(row: HTMLElement): void {
  const rows = [...row.parentElement!.querySelectorAll<HTMLElement>('.a-row')]
  const at = rows.indexOf(row)
  ;(rows[at + 1] ?? rows[at - 1])?.focus()
}

function AsideRow({ sessionId, aside, current }: { sessionId: string; aside: Aside; current: boolean }) {
  const openAside = useStore((s) => s.openAside)
  const deleteAside = useStore((s) => s.deleteAside)
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Backspace' && e.shiftKey) {
      e.preventDefault()
      focusNeighbour(e.currentTarget)
      deleteAside(sessionId, aside.id)
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
      e.preventDefault()
      openAside(aside.id)
    }
  }
  return (
    <div className={current ? 'a-row cur' : 'a-row'} role="button" tabIndex={0} onClick={() => openAside(aside.id)} onKeyDown={onKeyDown}>
      <span className="t">
        <AsideName aside={aside} />
      </span>
      <span className="r">
        <RowState aside={aside} />
        <button
          type="button"
          className="del"
          aria-label="Delete side chat"
          data-tip="Delete side chat"
          data-key={keyText({ key: 'Backspace', shift: true })}
          onClick={(e) => {
            e.stopPropagation()
            deleteAside(sessionId, aside.id)
          }}
        >
          ✕
        </button>
      </span>
    </div>
  )
}

export function AsideList({ sessionId, list, from }: { sessionId: string; list: Aside[]; from: string | undefined }) {
  return (
    <div className="aside-list">
      {byDay(list, Date.now()).map((g) => (
        <Fragment key={g.label}>
          <div className="day">{g.label}</div>
          {g.asides.map((a) => (
            <AsideRow key={a.id} sessionId={sessionId} aside={a} current={a.id === from} />
          ))}
        </Fragment>
      ))}
    </div>
  )
}
