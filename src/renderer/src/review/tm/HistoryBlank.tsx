// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function HistoryBlank(): React.JSX.Element {
  return (
    <div className="tm-blank">
      <div className="box">
        <BlankClock />
        <h2>No change-points yet</h2>
        <p>The timeline fills as the agent edits files — each turn’s changes become a point.</p>
      </div>
    </div>
  )
}

function BlankClock(): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.3}>
      <path d="M8 5v3l2 1.5" />
      <path d="M13.7 8A5.7 5.7 0 1 1 8 2.3c2.3 0 4.2 1.3 5.1 3.2" />
      <path d="M13.5 2.5v3h-3" />
    </svg>
  )
}
