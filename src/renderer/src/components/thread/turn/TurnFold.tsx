// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { useStore } from '../../../store'
import type { WorkedSections } from '@shared/protocol'
import { ChevronRight } from '../../icons'
import { GroupedActions, EditRollup } from '../actions/ActionFolds'
import { WakeRows } from '../actions/WakeRow'
import { turnElapsed } from './TurnStat'
import { layoutRect } from '../../../fontScale'
import type { FoldPoint } from '../answer-line'
import { useThreadSession } from '../thread-engine'

const clickable = (): boolean => localStorage.getItem('cc:turnFold') !== 'line'
const FOLDS = clickable()

const picked = new Map<string, boolean>()
const sessionPick = new Map<string, boolean>()
let under: WorkedSections | undefined
function settle(setting: WorkedSections): void {
  if (under !== undefined && under !== setting) {
    picked.clear()
    sessionPick.clear()
  }
  under = setting
}

const openers = new WeakMap<Element, () => void>()
export function openFoldHolding(node: Node): boolean {
  const at = node.parentElement!
  const rows = at.closest('.turn.assist')?.querySelectorAll(':scope > .content > .tf-row') ?? []
  const row = [...rows].find((r) => r.compareDocumentPosition(at) & Node.DOCUMENT_POSITION_PRECEDING)
  if (!row || at.checkVisibility()) return false
  openers.get(row)!()
  return true
}

export interface TurnFold {
  anchorId: string
  shut: boolean
  anchorY: number | undefined
  refocus: boolean
  toggle: (anchorY: number | undefined, refocus: boolean, byFind?: boolean) => void
}

export function useTurnFold(anchorId: string): TurnFold {
  const setting = useStore((s) => s.workedSections)
  const sid = useThreadSession()
  settle(setting)
  const [seen, setSeen] = useState(setting)
  const [click, setClick] = useState(() => ({
    shut: picked.get(anchorId) ?? sessionPick.get(sid),
    anchorY: undefined as number | undefined,
    refocus: false
  }))
  if (seen !== setting) {
    setSeen(setting)
    setClick({ shut: undefined, anchorY: undefined, refocus: false })
  }
  const shut = click.shut ?? setting !== 'expanded'
  return {
    anchorId,
    shut,
    anchorY: click.anchorY,
    refocus: click.refocus,
    toggle: (anchorY, refocus, byFind) => {
      picked.set(anchorId, !shut)
      if (!byFind) sessionPick.set(sid, !shut)
      setClick({ shut: !shut, anchorY, refocus })
    }
  }
}

function FoldLine({ fold, fading }: { fold: TurnFold; fading: boolean }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (fold.refocus) ref.current!.focus({ preventScroll: true })
  }, [])
  return (
    <button
      ref={ref}
      className={`answer-line tf-toggle${fading ? ' drain-hold' : ''}`}
      aria-expanded={true}
      aria-label="Collapse work"
      onClick={(e) => {
        const r = layoutRect(e.currentTarget)
        fold.toggle(r.top + r.height / 2, e.detail === 0)
      }}
    >
      <span className="tf-legend" aria-hidden="true">
        <ChevronRight className="tf-caret" />
        Collapse
      </span>
    </button>
  )
}

function FoldRow({
  fold,
  seg,
  timed,
  fading
}: {
  fold: TurnFold
  seg: number
  timed?: string | undefined
  fading: boolean
}) {
  const ref = useRef<HTMLButtonElement>(null)
  const ms = useStore((s) => (timed === undefined ? undefined : s.turnWork[timed]?.durationMs))
  useLayoutEffect(() => {
    const row = ref.current!
    openers.set(row, () => fold.toggle(undefined, false, true))
    if (fold.refocus) row.focus({ preventScroll: true })
    if (fold.anchorY === undefined) return
    const r = layoutRect(row)
    row.closest('.thread')!.scrollTop += r.top + r.height / 2 - fold.anchorY
  }, [])
  return (
    <button
      ref={ref}
      className={`tf-toggle tf-row tf-s${seg}${fading ? ' drain-hold' : ''}`}
      aria-expanded={false}
      onClick={(e) => fold.toggle(undefined, e.detail === 0)}
    >
      <span className="tf-lbl">
        <svg className="act-tool tf-glyph" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
          <path d="M6 4h7.5M6 8h7.5M6 12h7.5M2.5 4h.5M2.5 8h.5M2.5 12h.5" />
        </svg>
        {ms === undefined ? 'Worked' : `Worked for ${turnElapsed(ms)}`}
        <ChevronRight className="grp-chev" aria-hidden="true" />
      </span>
    </button>
  )
}

const loneGroup = (work: ReactElement[]): boolean =>
  work.length === 1 && (work[0]!.type === GroupedActions || work[0]!.type === EditRollup || work[0]!.type === WakeRows)

export type ReportShut = (seg: number, shut: boolean) => void

function FoldControl({ point, anchorId, fading, report }: { point: FoldPoint; anchorId: string; fading: boolean; report: ReportShut }) {
  const fold = useTurnFold(point.last ? anchorId : `${anchorId}:${point.seg}`)
  useLayoutEffect(() => {
    report(point.seg, fold.shut)
    return () => report(point.seg, false)
  }, [point.seg, fold.shut])
  return fold.shut ? (
    <FoldRow fold={fold} seg={point.seg} timed={point.last ? anchorId : undefined} fading={fading} />
  ) : (
    <FoldLine fold={fold} fading={fading} />
  )
}

export function withFoldLines(
  nodes: ReactElement[],
  points: FoldPoint[],
  { anchorId, fading, report }: { anchorId: string; fading: boolean; report: ReportShut }
): ReactElement[] {
  const out = [...nodes]
  for (const point of [...points].reverse()) {
    const at = out.findIndex((n) => n.key === point.id)
    if (at <= 0) continue
    const from = point.after === undefined ? 0 : out.findIndex((n) => n.key === point.after) + 1
    const key = `answer-line:${point.seg}`
    const control =
      !FOLDS || loneGroup(out.slice(from, at)) ? (
        <div key={key} className={`answer-line${fading ? ' drain-hold' : ''}`} role="separator" />
      ) : (
        <FoldControl key={key} point={point} anchorId={anchorId} fading={fading} report={report} />
      )
    out.splice(at, 0, control)
  }
  return out
}
