// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo } from 'react'
import { useStore } from '../../store'
import { shownStatuses } from '../../store/session-status'
import { liveRunSession, scheduledMark } from '../../store/schedule-selectors'
import { needLabel } from '../lib/presence'
import { ScheduleClock } from '../icons'
import { scheduledTip } from './schedule-words'
import { chordAria, chordLabel } from '../lib/chords'

function useWaitingRuns(): Set<string> {
  const sessions = useStore((s) => s.sessions)
  const statuses = useStore(shownStatuses)
  return useMemo(() => {
    const waiting = new Set<string>()
    for (const x of sessions) {
      if (!x.scheduledRun || x.archived) continue
      const status = statuses[x.id] ?? x.status
      if (status !== 'error' && needLabel(status)) waiting.add(x.id)
    }
    return waiting
  }, [sessions, statuses])
}

export function ScheduledNavRow() {
  const view = useStore((s) => s.view)
  const openSchedules = useStore((s) => s.openSchedules)
  const schedules = useStore((s) => s.schedules)
  const waiting = useWaitingRuns()
  const waits = (sid: string): boolean => waiting.has(sid)
  const mark = scheduledMark(schedules, waits)
  const waitingRuns = schedules.filter((t) => t.running && waits(liveRunSession(t) ?? '')).length

  return (
    <a
      className={`nav-sched${view === 'schedules' ? ' active' : ''}`}
      tabIndex={0}
      onClick={() => openSchedules()}
      onKeyDown={(e) => e.key === 'Enter' && openSchedules()}
      data-tip={mark ? scheduledTip(waitingRuns, schedules) : undefined}
      aria-keyshortcuts={chordAria('scheduled')}
    >
      <ScheduleClock className="nav-ck" />
      Scheduled
      {mark && (
        <span className="marks">
          <span className={`s-dot ${mark === 'needs-you' ? 'wait' : 'error'}`} />
        </span>
      )}
      <span className="nav-key">{chordLabel('scheduled')}</span>
    </a>
  )
}
