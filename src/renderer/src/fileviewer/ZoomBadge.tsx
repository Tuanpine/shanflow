// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { keyTip } from '../components/lib/chords'

export function ZoomBadge({
  zoom,
  onReset,
  className = 'fv-zoom-badge'
}: {
  zoom: number
  onReset: () => void
  className?: string
}): React.JSX.Element | null {
  if (zoom === 1) return null
  const pct = Math.round(zoom * 100)
  return (
    <button
      type="button"
      className={className}
      data-tip="Reset zoom" {...keyTip('zoomReset')}
      aria-label={`Zoom ${pct} percent — reset to 100%`}
      onClick={onReset}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
      </svg>
      {pct}%
    </button>
  )
}
