// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo, useRef, type RefObject } from 'react'
import type { DiffLine } from '@shared/protocol'
import { DiffText, makeLineTokenizer } from './diffTokens'
import { wordMarks } from './intraline'
import { useVirtualRows } from '../lib/useRowWindow'
import { useHighlightReady } from '../../fileviewer/highlight'
import type { LineRange } from '../../fileviewer/fileFind'
import { HunkKeepBox, hunkOrdinals, type HunkKeep } from './HunkKeepBox'

export function Diff({
  hunks,
  lang = 'plain',
  scrollRef,
  flashRow,
  signs = false,
  hunkKeep,
  find,
  intraline = false
}: {
  hunks: DiffLine[]
  lang?: string | undefined
  scrollRef?: RefObject<HTMLElement | null> | undefined
  flashRow?: number | undefined
  signs?: boolean
  hunkKeep?: HunkKeep | undefined
  find?: Map<number, LineRange[]> | undefined
  intraline?: boolean
}) {
  const highlightReady = useHighlightReady()
  const tok = useMemo(() => makeLineTokenizer(lang, highlightReady), [lang, highlightReady])
  const hunkOrd = useMemo(
    () => (hunkKeep ? hunkOrdinals(hunks, (l) => l.type === 'hunk') : []),
    [hunks, hunkKeep]
  )
  const emph = useMemo(() => (intraline ? wordMarks(hunks) : undefined), [intraline, hunks])

  const probeRef = useRef<HTMLDivElement>(null)
  const { first, end, padTop, padBottom, windowing } = useVirtualRows({
    scrollRef,
    probeRef,
    rowCount: hunks.length
  })
  const lo = windowing ? first : 0
  const hi = windowing ? end : hunks.length

  return (
    <div className={`diff${signs ? ' signed' : ''}`}>
      {windowing && (
        <div ref={probeRef} className="ln ctx" aria-hidden style={PROBE}>
          <div className="gut">0</div>
          <div className="txt"> </div>
        </div>
      )}
      {windowing && padTop > 0 && <div aria-hidden style={{ height: padTop }} />}
      {hunks.slice(lo, hi).map((l, k) => {
        const i = lo + k
        const flash = i === flashRow ? ' chg-flash' : ''
        if (l.type === 'hunk') {
          return <HunkHeaderRow key={i} text={l.text} flash={flash} rowIndex={i} ord={hunkOrd[i]!} hunkKeep={hunkKeep} />
        }
        const cls = l.type === 'add' ? 'add' : l.type === 'del' ? 'del' : 'ctx'
        const gut = l.type === 'add' ? l.newNo : l.type === 'del' ? l.oldNo : l.newNo
        const sign = l.type === 'add' ? '+' : l.type === 'del' ? '−' : ''
        return (
          <div className={`ln ${cls}${flash}`} key={i} data-row={i}>
            <div className="gut">{gut ?? ''}</div>
            <div className="txt">
              {signs && <span className="sg">{sign}</span>}
              <DiffText tokens={tok(l.text)} marks={find?.get(i)} emph={emph?.get(i)} />
            </div>
          </div>
        )
      })}
      {windowing && padBottom > 0 && <div aria-hidden style={{ height: padBottom }} />}
    </div>
  )
}

function HunkHeaderRow({
  text,
  flash,
  rowIndex,
  ord,
  hunkKeep
}: {
  text: string
  flash: string
  rowIndex: number
  ord: number
  hunkKeep?: HunkKeep | undefined
}): React.JSX.Element {
  const out = hunkKeep?.isOut(ord) ?? false
  return (
    <div className={`ln hh${flash}${hunkKeep && out ? ' out' : ''}`} data-row={rowIndex}>
      <div className="gut" />
      <div className="txt">
        {hunkKeep && <HunkKeepBox out={out} onToggle={() => hunkKeep.toggle(ord)} />}
        {text}
      </div>
    </div>
  )
}

const PROBE = {
  position: 'absolute',
  visibility: 'hidden',
  pointerEvents: 'none'
} as const
