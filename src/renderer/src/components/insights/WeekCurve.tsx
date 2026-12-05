// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PlanUsageBucket, PlanUsageSample } from '@shared/protocol'

const DAY_MS = 86_400_000
const X0 = 10
const X1 = 330
const Y0 = 96
const Y1 = 12

const x = (t: number, start: number, end: number): number =>
  X0 + ((t - start) / (end - start)) * (X1 - X0)
const y = (utilization: number): number =>
  Y0 - (Math.min(100, Math.max(0, utilization)) / 100) * (Y0 - Y1)

interface Point {
  at: number
  utilization: number
}

export function windowPoints(weekly: PlanUsageBucket, history: PlanUsageSample[], now: number): Point[] {
  const pts: Point[] = history
    .filter((s) => s.resetsAt === weekly.resetsAt && s.at <= now)
    .map((s) => ({ at: s.at, utilization: s.utilization }))
  pts.push({ at: now, utilization: weekly.utilization })
  return pts.sort((a, b) => a.at - b.at)
}

function dayLabels(start: number, now: number): { label: string; cls: string }[] {
  const today = new Date(now).setHours(0, 0, 0, 0)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start + i * DAY_MS + DAY_MS / 2)
    const isToday = d.setHours(0, 0, 0, 0) === today
    const label = new Date(d).toLocaleDateString(undefined, { weekday: 'short' })
    return { label, cls: isToday ? 'cur' : d.getTime() > today ? 'fut' : '' }
  })
}

export function WeekCurve({
  weekly,
  history
}: {
  weekly: PlanUsageBucket | null
  history: PlanUsageSample[]
}): React.JSX.Element {
  const now = Date.now()
  const pts = weekly ? windowPoints(weekly, history, now) : []
  const end = weekly ? Date.parse(weekly.resetsAt) : now + 7 * DAY_MS
  const start = end - 7 * DAY_MS
  const firstPt = pts[0]
  const lastPt = pts[pts.length - 1]
  const building = !firstPt || !lastPt || pts.length < 3 || lastPt.at - firstPt.at < DAY_MS

  const coords = pts.map((p) => ({ px: x(p.at, start, end), py: y(p.utilization) }))
  const line = coords.map((c) => `${c.px},${c.py}`).join(' ')
  const first = coords[0]
  const last = coords[coords.length - 1]
  const area =
    first && last
      ? `M${first.px},${Y0} L` + coords.map((c) => `${c.px},${c.py}`).join(' L') + ` L${last.px},${Y0} Z`
      : ''

  return (
    <div className={`pu-curve${building ? ' building' : ''}`}>
      <div className="pu-trend-h">
        <span className="lbl">This week</span>
      </div>
      <div className="pu-plot">
        <div className="pu-caps" aria-hidden="true">
          <span>100% limit</span>
          <span>Reset</span>
        </div>
        <svg
          className="pu-chart"
          viewBox="0 0 340 104"
          preserveAspectRatio="none"
          role="img"
          aria-label="Cumulative weekly usage from the last reset to now, against the 100% limit; days remaining until the next reset are empty"
        >
          <line className="pu-ceiling" x1={X0} y1={Y1} x2={X1} y2={Y1} />
          <line className="pu-reset" x1={X1} y1={Y1} x2={X1} y2={Y0} />
          {area && <path className="pu-area" d={area} />}
          {line && <polyline className="pu-line" points={line} />}
          {last && <line className="pu-nowline" x1={last.px} y1={Y1} x2={last.px} y2={Y0} />}
          {last && <circle className="pu-now" cx={last.px} cy={last.py} r={3.5} />}
        </svg>
      </div>
      <div className="pu-days">
        {dayLabels(start, now).map((d, i) => (
          <span key={i} className={d.cls}>
            {d.label}
          </span>
        ))}
      </div>
      <div className="pu-building">
        <svg viewBox="0 0 16 16">
          <circle cx="8" cy="8" r="6" />
          <path d="M8 5v3l2 1.3" />
        </svg>
        Building history
      </div>
    </div>
  )
}
