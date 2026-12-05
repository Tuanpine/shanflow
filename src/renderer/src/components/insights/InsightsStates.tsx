// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const SK_BAR_HEIGHTS = [42, 63, 55, 70, 48, 28, 80, 58, 66, 44, 74, 50, 61, 86]
const SK_STATS: [number, number, number][] = [
  [46, 78, 108],
  [40, 70, 100],
  [54, 52, 86],
  [48, 64, 120]
]

function SkRows({ count }: { count: number }): React.JSX.Element {
  return (
    <div className="sk-rows">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="sk" />
      ))}
    </div>
  )
}

export function LoadingSkeleton(): React.JSX.Element {
  return (
    <div className="ins-skel" role="status" aria-label="Computing insights from your transcripts">
      <div className="sk-div">
        <span className="sk" style={{ width: 56, height: 11 }} />
        <span className="rule" />
      </div>
      <div className="sk-strip">
        {SK_STATS.map(([lbl, num, sub], i) => (
          <div key={i} className="sk-stat">
            <span className="sk" style={{ width: lbl, height: 10 }} />
            <span className="sk" style={{ width: num, height: 22 }} />
            <span className="sk" style={{ width: sub, height: 9 }} />
          </div>
        ))}
      </div>
      <div className="card solo">
        <span className="sk" style={{ width: 128, height: 11 }} />
        <div className="sk-bars">
          {SK_BAR_HEIGHTS.map((h, i) => (
            <span key={i} className="sk" style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
      <div className="sk-cards2">
        <div className="card">
          <span className="sk" style={{ width: 96, height: 11 }} />
          <SkRows count={5} />
        </div>
        <div className="card">
          <span className="sk" style={{ width: 72, height: 11 }} />
          <SkRows count={3} />
        </div>
      </div>
    </div>
  )
}

export function EarlyPanel(): React.JSX.Element {
  return (
    <div className="early-panel">
      <svg viewBox="0 0 16 16" strokeWidth={1.3}>
        <circle cx="8" cy="8" r="6" />
        <path d="M8 5v3l2 1.3" />
      </svg>
      <span>
        <b>Insights fill in as you work</b>
      </span>
    </div>
  )
}
