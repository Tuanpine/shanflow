// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem, SubAgentMeta } from '@shared/protocol'
import type { Awaitable } from './transcript-store'

export interface SubAgentStore {
  record(agentSessionId: string, raw: unknown): void
  getRuns(agentSessionId: string): Awaitable<Record<string, HistoryItem[]>>
  getMeta(agentSessionId: string): Awaitable<Record<string, SubAgentMeta>>
  delete(agentSessionId: string): void
}
