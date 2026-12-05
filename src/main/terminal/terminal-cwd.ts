// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot } from '@shared/protocol'
import type { SessionStore } from '../ports'

export function terminalCwd(sessions: Pick<SessionStore, 'getSession'>, sessionId: string): string | undefined {
  const session = sessions.getSession(sessionId)
  return session && sessionRoot(session)
}
