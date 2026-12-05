// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
import { useStore } from '../../store'
import { sessionEngineOf } from '../../store/context-window'

export { ThreadEngineContext, useThreadEngine, useThreadSession, type ThreadScope } from './thread-scope'

export function useSessionEngine(sessionId: string | null): AgentEngine {
  return useStore((s) => sessionEngineOf(s, sessionId))
}
