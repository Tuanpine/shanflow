// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useState } from 'react'
import type { UsageDayBucket, UsageFilters, UsageHourBucket, UsageTimeBucket } from '@shared/protocol'
import { formatTokens, cacheHitPct } from '../../store'
import { CostFigure, fmtUsd } from './cost'
import { cellParts, cellValue, dayCells, hourCells, type TrendCell, type TrendParts, type TrendUnit } from './trend-cells'

const SEGS: readonly { part: keyof TrendParts; cls: string; word: string; legend: string; color: string }[] = [
  { part: 'warm', cls: 's-hit', word: 'warm', legend: 'Warm reads', color: 'var(--m-hit)' },
  { part: 'cold', cls: 's-miss', word: 'cold', legend: 'Cold reads', color: 'var(--m-miss)' },
  { part: 'output', cls: 's-out', word: 'output', legend: 'Output', color: 'var(--m-out)' }
]

const fmtValue = (v: number, unit: TrendUnit): string => (unit === 'cost' ? fmtUsd(v) : formatTokens(v))

function Segments({ parts }: { parts: TrendParts }): React.JSX.Element | null {
  const sum = parts.warm + parts.cold + parts.output
  if (sum <= 0) return null
  return (
    <>
      {SEGS.map(
        (s) => parts[s.part] > 0 && <div key={s.part} className={`tb-seg ${s.cls}`} style={{ height: `${(parts[s.part] / sum) * 100}%` }} />
      )}
    </>
  )
}

function SplitPop({ b, unit }: { b: UsageTimeBucket; unit: TrendUnit }): React.JSX.Element {
  const parts = cellParts(b, unit)
  return (
    <>
      {' '}
      · {cacheHitPct(b.cacheReadInputTokens, b.inputTokens)} warm
      <div className="r2">
        {SEGS.map((s) => (
          <Fragment key={s.part}>
            <span className="tb-mk" style={{ background: s.color }} />
            {fmtValue(parts[s.part], unit)} {s.word}
          </Fragment>
        ))}
      </div>
    </>
  )
}

interface BarProps {
  cell: TrendCell
  b: UsageTimeBucket
  max: number
  unit: TrendUnit
  split: boolean
}

function Bar({ cell, b, max, unit, split }: BarProps): React.JSX.Element {
  const h = Math.max(3, Math.round((cellValue(b, unit) / max) * 100))
  return (
    <div className="tb-cell">
      <div className="tb-bar" style={{ height: `${h}%` }}>
        {split ? <Segments parts={cellParts(b, unit)} /> : <div className="tb-seg s-tok" style={{ height: '100%' }} />}
      </div>
      <div className="tb-pop">
        <b>{cell.label}</b> · <b>{unit === 'cost' ? <CostFigure usd={b.cost.usd} unpriced={b.cost.unpriced} /> : formatTokens(b.tokens)}</b>
        {split && <SplitPop b={b} unit={unit} />}
      </div>
    </div>
  )
}

function EmptyBar({ cell }: { cell: TrendCell }): React.JSX.Element {
  return (
    <div className="tb-cell empty">
      <div className="tb-bar" />
      <div className="tb-pop">
        <b>{cell.label}</b>
        <div className="r2">no usage</div>
      </div>
    </div>
  )
}

function UnitSeg({ unit, onPick }: { unit: TrendUnit; onPick: (u: TrendUnit) => void }): React.JSX.Element {
  return (
    <div className="seg" role="group" aria-label="Unit">
      {(['tokens', 'cost'] as const).map((u) => (
        <button key={u} className={u === unit ? 'on' : ''} aria-pressed={u === unit} onClick={() => onPick(u)}>
          {u === 'tokens' ? 'Tokens' : 'Cost'}
        </button>
      ))}
    </div>
  )
}

function Legend(): React.JSX.Element {
  return (
    <div className="trend-legend">
      {SEGS.map((s) => (
        <span key={s.part}>
          <span className="sw" style={{ background: s.color }} />
          {s.legend}
        </span>
      ))}
    </div>
  )
}

function barsLabel(hourly: boolean, unit: TrendUnit, split: boolean): string {
  const scope = hourly ? 'Per hour today' : 'Per day over the window'
  return `${scope}${unit === 'cost' ? ', in dollars at list price' : ''}${split ? ', split into warm reads, cold reads and output' : ''}`
}

export function TrendCard({
  byDay,
  byHour,
  window,
  split
}: {
  byDay: UsageDayBucket[]
  byHour: UsageHourBucket[]
  window: UsageFilters['window']
  split: boolean
}): React.JSX.Element {
  const [unit, setUnit] = useState<TrendUnit>('tokens')
  const hourly = window === '1d'
  const cells = hourly ? hourCells(byHour) : dayCells(byDay, window)
  const max = Math.max(0, ...cells.map((c) => (c.bucket ? cellValue(c.bucket, unit) : 0))) || 1
  const ticks = cells.length > 3 ? [0, Math.floor(cells.length / 3), Math.floor((2 * cells.length) / 3)] : [0]

  return (
    <div className="card trend solo">
      <div className="card-top">
        <span className="lbl">Usage over time</span>
        <UnitSeg unit={unit} onPick={setUnit} />
      </div>
      {split && <Legend />}
      <div className="trend-bars" role="img" aria-label={barsLabel(hourly, unit, split)}>
        {cells.map((cell) =>
          cell.bucket && cell.bucket.tokens > 0 ? (
            <Bar key={cell.key} cell={cell} b={cell.bucket} max={max} unit={unit} split={split} />
          ) : (
            <EmptyBar key={cell.key} cell={cell} />
          )
        )}
      </div>
      <div className="trend-axis">
        {ticks.map((i) => (
          <span key={i}>{cells[i]?.label ?? ''}</span>
        ))}
        <span>Now</span>
      </div>
    </div>
  )
}
