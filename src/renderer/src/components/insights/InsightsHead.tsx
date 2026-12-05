// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function InsightsHead({
  seg,
  loading,
  onRefresh
}: {
  seg?: React.ReactNode
  loading: boolean
  onRefresh: () => void
}): React.JSX.Element {
  return (
    <div className="ins-head">
      <h1>Insights</h1>
      {seg}
      <button className={`ins-refresh${loading ? ' spin' : ''}`} data-tip="Refresh" onClick={onRefresh}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polyline points="23 4 23 10 17 10" />
          <polyline points="1 20 1 14 7 14" />
          <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
        </svg>
        Refresh
      </button>
    </div>
  )
}
