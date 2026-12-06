// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { fixMessage } from '@shared/code-review'
import { useStore } from '../../../store'
import { sendCodeReview, tally } from '../../thread/review/code-reviews'
import { findingOrdinal, findingSuffix, isDrawn, isOpen, stepFinding } from '../../changes/findings'
import type { FindingsView } from './useFindingsView'

const UP = 'M8 13.5v-11M4 6.5l4-4 4 4'
const DOWN = 'M8 2.5v11M4 9.5l4 4 4-4'
const X = 'M4 4l8 8M12 4l-8 8'

export const Ring = (): React.JSX.Element => (
  <svg className="crc-ring" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
    <circle cx="6" cy="6" r="4.6" />
  </svg>
)

export const DoneDisc = (): React.JSX.Element => (
  <svg className="crc-done" viewBox="0 0 12 12" fill="none" strokeWidth={1.5} strokeLinecap="round" aria-hidden="true">
    <circle cx="6" cy="6" r="4.6" />
    <path d="M3.8 6.1l1.5 1.5 2.9-3" />
  </svg>
)

export const focusReader = (el: Element): void => el.closest<HTMLElement>('.review-diff[tabindex]')?.focus()

function Ib({
  d,
  label,
  onClick,
  disabled
}: {
  d: string
  label: string
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void
  disabled?: boolean
}) {
  return (
    <button type="button" className="crc-ib" aria-label={label} data-tip={label} disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
        <path d={d} />
      </svg>
    </button>
  )
}

export function FindingsBar({ v, sessionId, onPick }: { v: FindingsView; sessionId: string; onPick: (id: string) => void }) {
  if (v.hidden) return null
  const key = v.review.key
  const cur = v.cur
  const hide = (e: React.MouseEvent<HTMLButtonElement>): void => {
    focusReader(e.currentTarget)
    useStore.getState().hideFindings({ sessionId, key, id: cur?.id ?? v.items[0]!.id })
  }
  const close = <Ib d={X} label="Hide findings" onClick={hide} />
  if (!cur || !v.items.some(isDrawn))
    return (
      <div className="crc-bar">
        <DoneDisc />
        <span>{tally(v.items, 0)}</span>
        <span className="crc-sp" />
        {close}
      </div>
    )
  const open = v.items.filter(isOpen)
  const prev = stepFinding(v.items, cur.id, -1)
  const next = stepFinding(v.items, cur.id, 1)
  const fixAll = open.length > 1 && v.known && !v.away
  const suffix = findingSuffix(v.items)
  return (
    <div className="crc-bar">
      <Ring />
      <span>
        Finding <b>{findingOrdinal(v.items, cur.id)}</b> of <b>{v.items.length}</b>
        {suffix && <span className="crc-q">{suffix}</span>}
      </span>
      <span className="crc-sp" />
      {(prev || next) && (
        <>
          <Ib d={UP} label="Previous finding" disabled={!prev} onClick={() => prev && onPick(prev)} />
          <Ib d={DOWN} label="Next finding" disabled={!next} onClick={() => next && onPick(next)} />
        </>
      )}
      {fixAll && (
        <button className="dc-btn sm" onClick={() => sendCodeReview(sessionId, key, fixMessage(open), 'fix-all')}>
          Fix all
        </button>
      )}
      {close}
    </div>
  )
}
