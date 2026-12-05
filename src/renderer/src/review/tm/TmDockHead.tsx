// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TimelinePoint } from './contract'
import type { TimelineScope } from './timelineScope'
import { TimelineScopePicker } from './TimelineScopePicker'
import { TmClock } from '../../components/review/DockHead'
import { FactDot } from '../../components/lib/FactDot'

export function TmDockHead({
  allPoints,
  count,
  scope,
  onScope,
  onExit
}: {
  allPoints: TimelinePoint[]
  count: number
  scope: TimelineScope
  onScope: (scope: TimelineScope) => void
  onExit: () => void
}) {
  return (
    <div className="dock-head tm-head">
      <TimelineScopePicker points={allPoints} scope={scope} onScope={onScope} />
      <span className="sc-dot" aria-hidden="true">
        <FactDot />
      </span>
      <span className="tm-sum">
        {count} point{count === 1 ? '' : 's'}
      </span>
      <span className="dspacer" />
      {}
      <button className="tm-exit" data-tip="Exit Time Machine" aria-label="Exit Time Machine" onClick={onExit}>
        <TmClock />
        Exit
      </button>
    </div>
  )
}
