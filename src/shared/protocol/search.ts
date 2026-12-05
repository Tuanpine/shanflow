// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionId } from './brand'

export interface SearchScope {
  projectIds?: string[]
  sessionId?: string
}

export interface SearchPassage {
  who: 'you' | 'agent'
  snippet: string
  anchor: number
}

export interface SearchHit {
  sessionId: SessionId
  passages: SearchPassage[]
  matches: number
}
