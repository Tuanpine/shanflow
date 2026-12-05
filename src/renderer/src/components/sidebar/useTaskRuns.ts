// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo } from 'react'
import type { Session } from '@shared/protocol'
import { useStore } from '../../store'
import { splitTaskRuns, type TaskRun } from './task-runs'

export function useTaskRuns(): { sessions: Session[]; taskRuns: TaskRun[] } {
  const sessions = useStore((s) => s.sessions)
  const schedules = useStore((s) => s.schedules)
  return useMemo(() => splitTaskRuns(sessions, schedules), [sessions, schedules])
}
