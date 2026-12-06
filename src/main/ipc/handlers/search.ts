// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot, type SearchScope, type Session } from '@shared/protocol'
import { isClaudeSession } from '@shared/engines'
import { searchTranscripts, type SearchableSession } from '../../composer/search'
import { SearchTextCache } from '../../composer/search-text-cache'
import type { HandlerContext, HandlersFor } from '../handler-context'

const inScope = (s: Session, scope?: SearchScope): boolean =>
  scope?.sessionId
    ? s.id === scope.sessionId
    : !scope?.projectIds?.length || scope.projectIds.includes(s.projectId)

export function searchHandlers(ctx: HandlerContext): HandlersFor<'searchSessions'> {
  const cache = new SearchTextCache((sessionId) => ctx.manager.reads.getHistory(sessionId))
  const searchable = (s: Session, agentSessionId: string): SearchableSession => {
    const base = { sessionId: s.id, projectPath: sessionRoot(s), agentSessionId, lastActiveAt: s.lastActiveAt ?? 0 }
    return isClaudeSession(s) ? base : { ...base, read: () => cache.items(base) }
  }
  return {
    searchSessions: (query: string, scope?: SearchScope) =>
      searchTranscripts(
        ctx.sessionStore
          .listAllSessions()
          .flatMap((s) => (s.agentSessionId && inScope(s, scope) ? [searchable(s, s.agentSessionId)] : [])),
        query
      )
  }
}
