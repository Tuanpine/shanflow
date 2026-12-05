// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UsageFilters } from '@shared/protocol'

type Window = NonNullable<UsageFilters['window']>

const WINDOWS: Window[] = ['1d', '7d', '30d', 'all']
const SEG_LABEL: Record<Window, string> = {
  '1d': 'Today',
  '7d': '7d',
  '30d': '30d',
  all: 'All time'
}

export function WinDivider({ window, onPick }: { window: Window; onPick: (w: Window) => void }): React.JSX.Element {
  return (
    <div className="win-divider">
      <span className="lbl">Window</span>
      <div className="seg" data-tip="Windows everything below">
        {WINDOWS.map((w) => (
          <button key={w} className={w === window ? 'on' : undefined} onClick={() => onPick(w)}>
            {SEG_LABEL[w]}
          </button>
        ))}
      </div>
      <span className="rule" />
    </div>
  )
}
