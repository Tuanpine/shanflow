// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PlanUsageSample } from '@shared/protocol'
import { WeekCurve } from './WeekCurve'
import { fmtResetAt, severity, weeklyBucket, type EnginePlan, type PlanLimit } from './plan-engines'

const CARD_SEVERITY = { '': '', warn: ' hot', crit: ' reached' } as const

function SubLimit({ limit }: { limit: PlanLimit }): React.JSX.Element {
  const pct = Math.round(limit.used)
  const cls = severity(limit.used)
  return (
    <div className={`pu-sub${cls && ` ${cls}`}`}>
      <div className="top">
        <span className="lbl">{limit.name}</span>
        <span className="num">{pct}%</span>
      </div>
      <div className="hbar">
        <i style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
    </div>
  )
}

function PlanSkeleton(): React.JSX.Element {
  return (
    <div className="pu-panel pu-skel" aria-hidden="true">
      <div className="pu-reading">
        <span className="sk" style={{ width: 110, height: 30 }} />
        <span className="sk" style={{ width: 172, height: 12, marginTop: 12 }} />
        <div className="sk-subs">
          <span className="sk" style={{ height: 10 }} />
          <span className="sk" style={{ height: 10 }} />
          <span className="sk" style={{ height: 10 }} />
        </div>
      </div>
      <span className="sk" style={{ minHeight: 150 }} />
    </div>
  )
}

function PlanPanel({
  reading,
  history,
  curve
}: {
  reading: EnginePlan
  history: PlanUsageSample[]
  curve: boolean
}): React.JSX.Element {
  const weekly = reading.weekly
  return (
    <div className="pu-panel">
      <div className="pu-reading">
        <div className="pu-hero">
          <span className="num">{weekly ? `${Math.round(weekly.used)}%` : '—'}</span>
          <span className="of">of the weekly limit</span>
        </div>
        {weekly?.resetsAt && (
          <div className="pu-read2">
            Resets <span className="reset">{fmtResetAt(weekly.resetsAt)}</span>
          </div>
        )}
        {weekly && (
          <div className="pu-over">
            <svg viewBox="0 0 16 16">
              <path d="M8 1L1 14h14L8 1z" />
              <path d="M8 6v3.5M8 11.6v.1" />
            </svg>
            Limit reached
          </div>
        )}
        <div className="pu-subs">
          {reading.subs.map((s) => (
            <SubLimit key={s.name} limit={s} />
          ))}
        </div>
      </div>
      {curve && <WeekCurve weekly={weeklyBucket(weekly)} history={history} />}
    </div>
  )
}

export function PlanCard({
  reading,
  history,
  ready,
  curve = true,
  mark,
  lines
}: {
  reading: EnginePlan | null
  history: PlanUsageSample[]
  ready: boolean
  curve?: boolean
  mark?: React.ReactNode
  lines?: React.ReactNode
}): React.JSX.Element {
  const hot = !lines && reading?.weekly ? CARD_SEVERITY[severity(reading.weekly.used)] : ''

  return (
    <div className={`card plan solo${hot}`}>
      <div className="card-top">
        {mark}
        <span className="lbl">Plan usage</span>
        <span className="free-tag">Included</span>
      </div>

      {lines ??
        (!reading ? (
          ready ? (
            <div className="early-line">Appears after your first session</div>
          ) : (
            <PlanSkeleton />
          )
        ) : (
          <PlanPanel reading={reading} history={history} curve={curve} />
        ))}
    </div>
  )
}
