// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useRef, useState } from 'react'
import type { TimelinePoint } from './contract'
import { isComposing } from '../../components/lib/keyboard'
import { FactDot, Facts } from '../../components/lib/FactDot'
import { PointFiles } from './PointFiles'
import { PointSummary, useJustSummarized } from './PointSummary'
import {
  fmtPointTime,
  plural,
  pointRowLabel,
  type TimelineScope
} from './timelineScope'

export function HistorySpine({
  points,
  selIdx,
  scope,
  shownPath,
  onSelect,
  onFile,
  onSummarize
}: {
  points: TimelinePoint[]
  selIdx: number
  scope: TimelineScope
  shownPath: string | null
  onSelect: (index: number) => void
  onFile: (path: string) => void
  onSummarize: (pointId: string) => void
}) {
  const spineRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    spineRef.current
      ?.querySelector(`.tp-row[data-i="${selIdx}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [selIdx, points.length])

  const [folded, setFolded] = useState<string | null>(null)
  const fresh = useJustSummarized(points[selIdx])
  const pick = (i: number): void => {
    const id = points[i]?.pointId ?? null
    if (i === selIdx) return setFolded((f) => (f === id ? null : id))
    setFolded(null)
    onSelect(i)
  }

  const newestFirst = points.map((p, i) => ({ p, i })).reverse()
  const onRowKey = spineRowKeys(pick)
  return (
    <div className="tm-spine" ref={spineRef} role="listbox" aria-label="History points">
      {newestFirst.map(({ p, i }) => {
        const cls = i === selIdx ? ' on' : i < selIdx ? ' reached' : ''
        const open = i === selIdx && folded !== p.pointId
        const label = pointRowLabel(p, i, points.length, scope)
        return (
          <Fragment key={p.pointId}>
          <div
            className={`tp-row${cls}${open ? ' open' : ''}`}
            data-i={i}
            role="option"
            aria-selected={i === selIdx}
            aria-expanded={i === selIdx ? open : undefined}
            tabIndex={i === selIdx ? 0 : -1}
            data-tip={p.promptPreview}
            onClick={() => pick(i)}
            onKeyDown={(e) => onRowKey(e, i)}
          >
            <span className="tp-dot" />
            <div className="top">
              <svg className="tp-chev" viewBox="0 0 10 10" aria-hidden>
                <path d="M3.5 2 6.5 5l-3 3" />
              </svg>
              <span className="t">{fmtPointTime(p.at)}</span>
              {label.turn != null && <span className="tp-turn"><Facts text={label.turn} /></span>}
              {label.sess != null && (
                <span className="sess" data-tip={`Session: ${label.sess}`}>
                  {label.sess}
                </span>
              )}
              <PointCounts p={p} />
            </div>
            <PointSummary point={p} open={open} fresh={fresh} onSummarize={onSummarize} />
          </div>
          {open && <PointFiles files={p.files} shownPath={shownPath} onOpen={onFile} onKey={fileRowKey} />}
          </Fragment>
        )
      })}
    </div>
  )
}

function PointCounts({ p }: { p: TimelinePoint }) {
  const { additions: add, deletions: del } = p
  return (
    <span className="d">
      {plural(p.files.length, 'file')}
      {(add > 0 || del > 0) && <FactDot />}
      {add > 0 && <span className="plus">+{add}</span>}
      {add > 0 && del > 0 && ' '}
      {del > 0 && <span className="minus">−{del}</span>}
    </span>
  )
}

const MOVE: Record<string, (rows: HTMLElement[], at: number) => number> = {
  ArrowDown: (rows, at) => Math.min(at + 1, rows.length - 1),
  ArrowUp: (_, at) => Math.max(at - 1, 0),
  Home: () => 0,
  End: (rows) => rows.length - 1
}

function spineRowKeys(select: (i: number) => void) {
  return (e: React.KeyboardEvent<HTMLElement>, i: number): void => {
    if (e.target !== e.currentTarget || e.defaultPrevented || isComposing(e) || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Enter' || e.key === ' ') select(i)
    else if (!moveFocus(e.currentTarget, e.key)) return
    e.preventDefault()
  }
}

function moveFocus(row: HTMLElement, key: string): boolean {
  const move = MOVE[key]
  const spine = row.closest('.tm-spine')
  if (!move || !spine) return false
  const rows = [...spine.querySelectorAll<HTMLElement>(':scope > .tp-row, :scope > .tp-files > .rfile')]
  const to = rows[move(rows, rows.indexOf(row))]
  to?.focus()
  to?.scrollIntoView({ block: 'nearest' })
  return true
}

function fileRowKey(e: React.KeyboardEvent<HTMLElement>, open: () => void): void {
  if (e.target !== e.currentTarget || e.defaultPrevented || isComposing(e) || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'Enter' || e.key === ' ') open()
  else if (!moveFocus(e.currentTarget, e.key)) return
  e.preventDefault()
}
