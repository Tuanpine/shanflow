// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { basename } from 'path'
import { sessionRoot } from '@shared/protocol'
import type { SessionStore } from '../ports'

export interface TerminalHome {
  projectId: string
  cwd: string
  worktree?: string | undefined
}

export function terminalHome(sessions: Pick<SessionStore, 'getSession'>, sessionId: string): TerminalHome | undefined {
  const session = sessions.getSession(sessionId)
  if (!session) return undefined
  const entered = session.enteredWorktree
  const worktree = entered ? (entered.branch ?? basename(entered.path)) : session.worktree?.name
  return { projectId: session.projectId, cwd: sessionRoot(session), ...(worktree && { worktree }) }
}
