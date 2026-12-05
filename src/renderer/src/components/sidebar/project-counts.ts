// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProjectId, SessionStatus } from '@shared/protocol'
import type { State } from '../../store/types'
import { shownStatuses } from '../../store/session-status'
import { effectiveStatus } from '../lib/presence'

const NEEDS_YOU = new Set<SessionStatus>(['awaiting-permission', 'awaiting-input', 'stopped', 'error'])

type CountInput = Pick<State, 'sessions' | 'statuses' | 'tasks' | 'inbox'>
type CountState = Pick<State, 'sessions' | 'statuses' | 'presenceLit' | 'runMeta' | 'runPhase' | 'tasks' | 'inbox'>
type Counts = { needsYou: number; inbox: number }

const ZERO: Counts = { needsYou: 0, inbox: 0 }
let last: { input: CountInput; byProject: Map<ProjectId, Counts> } | undefined

const sameInput = (a: CountInput, b: CountInput): boolean =>
  a.sessions === b.sessions && a.statuses === b.statuses && a.tasks === b.tasks && a.inbox === b.inbox

function countsByProject(s: CountState): Map<ProjectId, Counts> {
  const input = { sessions: s.sessions, statuses: shownStatuses(s), tasks: s.tasks, inbox: s.inbox }
  if (last && sameInput(last.input, input)) return last.byProject
  const byProject = new Map<ProjectId, Counts>()
  for (const x of input.sessions) {
    const c = byProject.get(x.projectId) ?? { needsYou: 0, inbox: 0 }
    if (NEEDS_YOU.has(effectiveStatus(input.statuses[x.id] ?? x.status, s.tasks[x.id]))) c.needsYou++
    c.inbox += s.inbox[x.id] ?? 0
    byProject.set(x.projectId, c)
  }
  last = { input, byProject }
  return byProject
}

export const needsYouCount = (s: CountState, projectId: ProjectId): number =>
  (countsByProject(s).get(projectId) ?? ZERO).needsYou

export const inboxCount = (s: CountState, projectId: ProjectId): number =>
  (countsByProject(s).get(projectId) ?? ZERO).inbox
