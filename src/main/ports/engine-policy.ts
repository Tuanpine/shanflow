// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, SessionId } from '@shared/protocol'

export type Reach = 'message' | 'start' | 'delegate' | 'schedule'

export interface SessionRef {
  sessionId?: SessionId | undefined
  engine: AgentEngine
  agentSessionId?: string | undefined
}

export interface EnginePolicy {
  refusal(from: SessionRef, to: SessionRef, via: Reach): string | undefined
  acceptsAppPrompts(to: SessionRef): boolean
  pullsResults(ref: SessionRef): boolean
}
