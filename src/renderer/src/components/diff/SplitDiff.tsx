// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import type { DiffLine } from '@shared/protocol'
import { toSplitRows, type SplitCell, type SplitRow } from './splitRows'
import { DiffText, makeLineTokenizer, type Line } from './diffTokens'
import { useVirtualRows } from '../lib/useRowWindow'
import { selectSplitSide } from './splitSelect'
import { useHighlightReady } from '../../fileviewer/highlight'
import type { LineRange } from '../../fileviewer/fileFind'
import { HunkKeepBox, hunkOrdinals, type HunkKeep } from './HunkKeepBox'
import { intralineRanges } from './intraline'

export interface SplitFind {
  side: 'l' | 'r'
  byRow: Map<number, LineRange[]>
}

const isModPair = (r: SplitRow): boolean => r.kind === 'change' && !!r.left && !!r.right

const gutClass = (col: 'l' | 'r', filled: boolean, side: string, mod: boolean): string =>
  `gut ${col} ${filled ? side : 'blank'}${mod ? ' mod' : ''}`

function Cell({
  cell,
  side,
  col,
  tok,
  marks,
  emph,
  mod
}: {
  cell: SplitCell | null | undefined
  side: 'del' | 'add' | 'ctx'
  col: 'l' | 'r'
  tok: (text: string) => Line
  marks?: LineRange[] | undefined
  emph?: LineRange[] | undefined
  mod?: boolean
}) {
  if (!cell) return <div className={`txt blank ${col}`} />
  const sign = side === 'del' ? '−' : side === 'add' ? '+' : ''
  return (
    <div className={`txt ${side} ${col}${mod ? ' mod' : ''}`}>
      {sign && <span className="sg">{sign}</span>}
      <DiffText tokens={tok(cell.text)} marks={marks} emph={emph} />
    </div>
  )
}

export function SplitDiff({
  hunks,
  splitRows,
  lang = 'plain',
  scrollRef,
  flashRow,
  hunkKeep,
  find,
  intraline = false,
  wrap = false,
  syncScroll = false
}: {
  hunks: DiffLine[]
  splitRows?: SplitRow[] | undefined
  lang?: string | undefined
  scrollRef?: RefObject<HTMLElement | null> | undefined
  flashRow?: number | undefined
  hunkKeep?: HunkKeep | undefined
  find?: SplitFind | undefined
  intraline?: boolean
  wrap?: boolean
  syncScroll?: boolean
}) {
  const highlightReady = useHighlightReady()
  const rows = useMemo(() => splitRows ?? toSplitRows(hunks), [splitRows, hunks])
  const tok = useMemo(() => makeLineTokenizer(lang, highlightReady), [lang, highlightReady])
  const hunkOrd = useMemo(
    () => (hunkKeep ? hunkOrdinals(rows, (r) => r.kind === 'hunk') : []),
    [rows, hunkKeep]
  )
  const emph = useMemo(() => {
    if (!intraline) return undefined
    const m = new Map<number, { del: LineRange[]; add: LineRange[] }>()
    rows.forEach((r, i) => {
      if (r.kind !== 'change' || !r.left || !r.right) return
      const ranges = intralineRanges(r.left.text, r.right.text)
      if (ranges) m.set(i, ranges)
    })
    return m
  }, [intraline, rows])

  const probeRef = useRef<HTMLDivElement>(null)
  const { first, end, padTop, padBottom, windowing } = useVirtualRows({
    scrollRef,
    probeRef,
    rowCount: rows.length
  })
  const lo = windowing ? first : 0
  const hi = windowing ? end : rows.length

  const lRef = useRef<HTMLDivElement>(null)
  const rRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!syncScroll || wrap) return
    const l = lRef.current
    const r = rRef.current
    if (!l || !r) return
    const a = (): void => {
      r.scrollLeft = l.scrollLeft
    }
    const b = (): void => {
      l.scrollLeft = r.scrollLeft
    }
    l.addEventListener('scroll', a)
    r.addEventListener('scroll', b)
    return () => {
      l.removeEventListener('scroll', a)
      r.removeEventListener('scroll', b)
    }
  }, [syncScroll, wrap])

  if (wrap) {
    return (
      <div className="diff split" onMouseDown={selectSplitSide}>
        {rows.map((r, i) => (
          <WrapRow key={i} r={r} i={i} flashRow={flashRow} hunkKeep={hunkKeep} hunkOrd={hunkOrd} tok={tok} find={find} emph={emph} />
        ))}
      </div>
    )
  }

  const renderSide = (col: 'l' | 'r') => (
    <div className={`spane ${col}`} ref={col === 'l' ? lRef : rRef}>
      <div className="srows">
        {windowing && padTop > 0 && (
          <div aria-hidden style={{ gridColumn: '1 / -1', height: padTop }} />
        )}
        {rows.slice(lo, hi).map((r, k) => {
          const i = lo + k
          const flash = i === flashRow ? ' chg-flash' : ''
          if (r.kind === 'hunk') {
            const out = hunkKeep?.isOut(hunkOrd[i]!) ?? false
            return (
              <div className={`ln hh${flash}${hunkKeep && out ? ' out' : ''}`} key={i} data-row={i}>
                {col === 'l' ? (
                  <div className="txt full">
                    {hunkKeep && (
                      <HunkKeepBox out={out} onToggle={() => hunkKeep.toggle(hunkOrd[i]!)} />
                    )}
                    {r.text}
                  </div>
                ) : (
                  <div className="txt full">{' '}</div>
                )}
              </div>
            )
          }
          const cell = col === 'l' ? r.left : r.right
          const side = r.kind === 'ctx' ? 'ctx' : col === 'l' ? 'del' : 'add'
          const mod = isModPair(r)
          const rowEmph = emph?.get(i)
          return (
            <div className={`ln${flash}`} key={i} data-row={i}>
              <div className={gutClass(col, !!cell, side, mod)}>{cell?.no ?? ''}</div>
              <Cell
                cell={cell}
                side={side}
                col={col}
                tok={tok}
                marks={find?.side === col ? find.byRow.get(i) : undefined}
                emph={col === 'l' ? rowEmph?.del : rowEmph?.add}
                mod={mod}
              />
            </div>
          )
        })}
        {windowing && padBottom > 0 && (
          <div aria-hidden style={{ gridColumn: '1 / -1', height: padBottom }} />
        )}
      </div>
    </div>
  )

  return (
    <div className="diff split" onMouseDown={selectSplitSide}>
      {windowing && (
        <div ref={probeRef} className="txt" aria-hidden style={PROBE}>
          {' '}
        </div>
      )}
      {renderSide('l')}
      {renderSide('r')}
    </div>
  )
}

function WrapRow({
  r,
  i,
  flashRow,
  hunkKeep,
  hunkOrd,
  tok,
  find,
  emph
}: {
  r: SplitRow
  i: number
  flashRow?: number | undefined
  hunkKeep?: HunkKeep | undefined
  hunkOrd: number[]
  tok: (text: string) => Line
  find?: SplitFind | undefined
  emph?: Map<number, { del: LineRange[]; add: LineRange[] }> | undefined
}): React.JSX.Element {
  const flash = i === flashRow ? ' chg-flash' : ''
  if (r.kind === 'hunk') {
    const out = hunkKeep?.isOut(hunkOrd[i]!) ?? false
    return (
      <div className={`ln hh${flash}${hunkKeep && out ? ' out' : ''}`} data-row={i}>
        <div className="txt full">
          {hunkKeep && <HunkKeepBox out={out} onToggle={() => hunkKeep.toggle(hunkOrd[i]!)} />}
          {r.text}
        </div>
      </div>
    )
  }
  const lSide = r.kind === 'ctx' ? 'ctx' : 'del'
  const rSide = r.kind === 'ctx' ? 'ctx' : 'add'
  const mod = isModPair(r)
  const rowMarks = find?.byRow.get(i)
  const rowEmph = emph?.get(i)
  return (
    <div className={`ln${flash}`} data-row={i}>
      <div className={gutClass('l', !!r.left, lSide, mod)}>{r.left?.no ?? ''}</div>
      <Cell cell={r.left} side={lSide} col="l" tok={tok} marks={find?.side === 'l' ? rowMarks : undefined} emph={rowEmph?.del} mod={mod} />
      <div className={gutClass('r', !!r.right, rSide, mod)}>{r.right?.no ?? ''}</div>
      <Cell cell={r.right} side={rSide} col="r" tok={tok} marks={find?.side === 'r' ? rowMarks : undefined} emph={rowEmph?.add} mod={mod} />
    </div>
  )
}

const PROBE = { position: 'absolute', visibility: 'hidden', pointerEvents: 'none' } as const
