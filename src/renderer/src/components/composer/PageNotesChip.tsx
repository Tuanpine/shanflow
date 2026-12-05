// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import { useStore } from '../../store'
import { addressParts } from '../browser/address'
import { TrashGlyph, XGlyph } from '../browser/annotate/annotIcons'
import { markLabel, type MarkShot, type PageMark } from '../browser/annotate/marks'
import { useShotImage } from '../browser/annotate/useShotImage'
import { useDismiss } from '../lib/overlay/useDismiss'
import { FactDot } from '../lib/FactDot'

const NO_MARKS: PageMark[] = []
const NO_SHOTS: MarkShot[] = []

export function PageNotesChip({ sessionId }: { sessionId: string }): React.JSX.Element | null {
  const marks = useStore((s) => s.browserMarks[sessionId] ?? NO_MARKS)
  const shots = useStore((s) => s.browserShots[sessionId] ?? NO_SHOTS)
  const clearMarks = useStore((s) => s.clearMarks)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(open, ref, () => setOpen(false))
  const first = marks[0]
  if (!first) return null
  const { host, path } = addressParts(first.url)
  return (
    <div className="att-wrap" ref={ref}>
      <span className="att" data-tip={`${host}${path}`}>
        <Thumb shot={shots.find((sh) => sh.id === first.shotId)} marks={marks} />
        <button className="att-open" aria-expanded={open} onClick={() => setOpen(!open)}>
          Page notes
          <FactDot />
          {marks.length}
        </button>
        <span className="sub">{host}</span>
        <button className="ico-btn" data-tip="Remove all" aria-label="Remove all marks" onClick={() => clearMarks(sessionId)}>
          <XGlyph />
        </button>
      </span>
      {open && <MarkList marks={marks} />}
    </div>
  )
}

function Thumb({ shot, marks }: { shot: MarkShot | undefined; marks: readonly PageMark[] }): React.JSX.Element {
  const url = useShotImage(shot?.id)
  const on = shot ? marks.filter((m) => m.shotId === shot.id) : []
  const pct = (v: number, of: number): string => `${(v / of) * 100}%`
  return (
    <span className="th" style={url ? { backgroundImage: `url(${url})` } : undefined} aria-hidden="true">
      {shot &&
        on.map((m) => (
          <i
            key={m.id}
            style={{
              left: pct(m.box.x - shot.scroll.x, shot.cssW),
              top: pct(m.box.y - shot.scroll.y, shot.cssH),
              width: pct(m.box.width, shot.cssW),
              height: pct(m.box.height, shot.cssH)
            }}
          />
        ))}
    </span>
  )
}

function MarkList({ marks }: { marks: readonly PageMark[] }): React.JSX.Element {
  const removeMark = useStore((s) => s.removeMark)
  return (
    <div className="att-list" role="list" aria-label="Page notes">
      {marks.map((m, i) => (
        <div className="att-row" role="listitem" key={m.id}>
          <span className="no">{i + 1}</span>
          <span className="tx">
            <span className="what">{markLabel(m)}</span>
            {m.note && <span className="note">{m.note}</span>}
          </span>
          <button className="ico-btn" data-tip="Remove mark" aria-label="Remove this mark" onClick={() => removeMark(m.id)}>
            <TrashGlyph />
          </button>
        </div>
      ))}
    </div>
  )
}
