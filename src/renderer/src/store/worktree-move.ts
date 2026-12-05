// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session, SessionStatus } from '@shared/protocol'
import { shownStatuses } from './session-status'
import type { State } from './types'

const AT_WORK: ReadonlySet<SessionStatus | undefined> = new Set(['running', 'awaiting-input', 'awaiting-permission'])

export const MOVE_HELD = 'A turn is running'

export const moveHeldTip = (held: Pick<Session, 'id' | 'title'>, sessionId: string): string =>
  held.id === sessionId ? 'Waits for this turn to end' : `Waits for “${held.title}” to end`

export function moveHeldBy(
  s: Pick<State, 'sessions' | 'tasks' | 'statuses' | 'presenceLit' | 'runMeta' | 'runPhase'>,
  projectId: string
): Session | undefined {
  const shown = shownStatuses(s)
  return s.sessions.find(
    (x) =>
      x.projectId === projectId &&
      !x.worktree &&
      !x.enteredWorktree &&
      (AT_WORK.has(shown[x.id]) || Object.values(s.tasks[x.id] ?? {}).some((t) => t.isBackgrounded && (t.status === 'running' || t.status === 'pending')))
  )
}
