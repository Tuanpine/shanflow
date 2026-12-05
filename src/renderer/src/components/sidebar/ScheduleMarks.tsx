// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session } from '@shared/protocol'
import { useStore } from '../../store'
import { firstRepeatOf, taskOfRun } from '../../store/schedule-selectors'
import { ScheduleClock } from '../icons'
import { repeatTip, runName } from './schedule-words'

export function useRunName(session: Session | undefined): string | undefined {
  return useStore((s) => (session?.scheduledRun ? runName(taskOfRun(s.schedules, session), session) : undefined))
}

export function RepeatMark({ sessionId }: { sessionId: string }) {
  const repeat = useStore((s) => firstRepeatOf(s.schedules, sessionId))
  if (!repeat) return null
  return (
    <span className="rep" data-tip={repeatTip(repeat)}>
      <ScheduleClock className="rep-ck" />
    </span>
  )
}
