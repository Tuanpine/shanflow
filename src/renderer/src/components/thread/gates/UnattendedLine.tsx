// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { formatClock } from '@shared/schedule-time'
import { useStore } from '../../../store'
import { ScheduleClock } from '../../icons'

export function UnattendedLine({ requestId, safe }: { requestId: string; safe: string }) {
  const at = useStore((s) => s.gateDeadlines[requestId])
  if (at === undefined) return null
  return (
    <div className="perm-unatt" data-tip="Nobody’s watching this run">
      <ScheduleClock />
      <span>
        {`${safe} at `}
        <b>{formatClock(at)}</b>
        {' if nobody answers'}
      </span>
    </div>
  )
}
