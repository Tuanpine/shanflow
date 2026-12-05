// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo } from 'react'
import type { DiffLine } from '@shared/protocol'
import { MarkdownText } from '../thread/MarkdownText'
import { toSplitRows, type SplitRow } from './splitRows'
import { selectSplitSide } from './splitSelect'

function MdBody({ text }: { text: string }) {
  if (text.trim() === '') return <span className="mdd-blank"> </span>
  return <MarkdownText text={text} doc />
}

export function MdDiff({ hunks, flashRow }: { hunks: DiffLine[]; flashRow?: number | undefined }) {
  return (
    <div className="md-preview md-rich">
      {hunks.map((l, i) => {
        const flash = i === flashRow ? ' chg-flash' : ''
        if (l.type === 'hunk') {
          return (
            <div className={`mdd-row hunk${flash}`} key={i} data-row={i}>
              <span className="mdd-sign" />
              <div className="mdd-body">{l.text}</div>
            </div>
          )
        }
        const sign = l.type === 'add' ? '+' : l.type === 'del' ? '−' : ''
        return (
          <div className={`mdd-row ${l.type}${flash}`} key={i} data-row={i}>
            <span className="mdd-sign">{sign}</span>
            <div className="mdd-body">
              <MdBody text={l.text} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function MdSplitDiff({
  hunks,
  splitRows,
  flashRow
}: {
  hunks: DiffLine[]
  splitRows?: SplitRow[] | undefined
  flashRow?: number | undefined
}) {
  const rows = useMemo(() => splitRows ?? toSplitRows(hunks), [splitRows, hunks])
  return (
    <div className="md-preview md-rich split" onMouseDown={selectSplitSide}>
      {rows.map((r, i) => {
        const flash = i === flashRow ? ' chg-flash' : ''
        if (r.kind === 'hunk') {
          return (
            <div className={`mdd-srow hunk${flash}`} key={i} data-row={i}>
              <div className="mdd-scell full">{r.text}</div>
            </div>
          )
        }
        const lSide = r.kind === 'ctx' ? '' : 'del'
        const rSide = r.kind === 'ctx' ? '' : 'add'
        return (
          <div className={`mdd-srow${flash}`} key={i} data-row={i}>
            <div className={`mdd-scell l ${r.left ? lSide : 'blank'}`}>
              {r.left ? <MdBody text={r.left.text} /> : null}
            </div>
            <div className={`mdd-scell r ${r.right ? rSide : 'blank'}`}>
              {r.right ? <MdBody text={r.right.text} /> : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}
