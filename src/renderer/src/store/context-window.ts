// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
import { nominalContextWindow } from '@shared/protocol'
import { sessionEngine } from '@shared/codex'
import type { State } from './types'

export function sessionEngineOf(s: Partial<Pick<State, 'sessions'>>, sessionId: string | null): AgentEngine {
  const session = s.sessions?.find((x) => x.id === sessionId)
  return session ? sessionEngine(session) : 'claude'
}

export function advertisedWindow(s: State, sessionId: string): number {
  if (sessionEngineOf(s, sessionId) === 'codex') return 0
  const model = s.effectiveOptions(sessionId).model
  const row = s.supportedModels.find((m) => m.value === model)
  return row ? nominalContextWindow(row) : 0
}
