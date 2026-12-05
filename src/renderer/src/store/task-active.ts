// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionStatus } from '@shared/protocol'
import { tasksActive } from '../components/lib/presence'
import type { State } from './types'

let cached: { from: State['tasks']; out: Readonly<Record<string, true>> } | undefined

const sameKeys = (a: Readonly<Record<string, true>>, b: Readonly<Record<string, true>>): boolean => {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => b[k])
}

export function taskActiveSessions(s: Pick<State, 'tasks'>): Readonly<Record<string, true>> {
  if (cached?.from === s.tasks) return cached.out
  const out: Record<string, true> = {}
  for (const [sid, tasks] of Object.entries(s.tasks)) if (tasksActive(tasks)) out[sid] = true
  cached = { from: s.tasks, out: cached && sameKeys(cached.out, out) ? cached.out : out }
  return cached.out
}

export const withActiveTasks = (status: SessionStatus, active: boolean | undefined): SessionStatus =>
  status === 'idle' && active ? 'running' : status
