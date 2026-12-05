// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session, SessionStatus } from '@shared/protocol'
import { effectiveStatus } from '../components/lib/presence'
import type { SessionTask } from './task-types'

export { childrenOf } from '@shared/nesting'

type Lineage = Pick<Session, 'id' | 'parentId'>

export function parentOf<S extends Lineage>(sessions: readonly S[], s: Pick<Session, 'parentId'>): S | undefined {
  return s.parentId ? sessions.find((x) => x.id === s.parentId) : undefined
}

export function nestedIds(sessions: readonly Lineage[]): Set<string> {
  const ids = new Set(sessions.map((s) => s.id))
  return new Set(sessions.filter((s) => !!s.parentId && ids.has(s.parentId)).map((s) => s.id))
}

const STATE_WORD: Record<SessionStatus, string> = {
  error: 'failed',
  'awaiting-permission': 'needs you',
  'awaiting-input': 'needs you',
  running: 'running',
  stopped: 'stopped',
  idle: 'idle'
}

export function nestStateWord(status: SessionStatus): string {
  return STATE_WORD[status]
}

export interface FamilyFold {
  error: number
  wait: number
  run: number
  total: number
  tally: string
}

const LOUD: Partial<Record<SessionStatus, 'error' | 'wait' | 'run'>> = {
  error: 'error',
  'awaiting-permission': 'wait',
  'awaiting-input': 'wait',
  running: 'run'
}

export function familyFold(
  children: readonly Pick<Session, 'id' | 'status'>[],
  statuses: Record<string, SessionStatus>,
  tasks: Record<string, Record<string, SessionTask>>
): FamilyFold {
  const fold = { error: 0, wait: 0, run: 0, total: children.length }
  const words = new Map<string, number>()
  for (const child of children) {
    const status = effectiveStatus(statuses[child.id] ?? child.status, tasks[child.id])
    const loud = LOUD[status]
    if (loud) fold[loud]++
    const word = STATE_WORD[status]
    words.set(word, (words.get(word) ?? 0) + 1)
  }
  return { ...fold, tally: [...words].map(([word, n]) => `${n} ${word}`).join(', ') }
}
