// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createContext, useContext } from 'react'
import type { AgentEngine } from '@shared/protocol'

export interface ThreadScope {
  sessionId: string
  engine: AgentEngine
}

export const ThreadEngineContext = createContext<ThreadScope>({ sessionId: '', engine: 'claude' })

export function useThreadEngine(): AgentEngine {
  return useContext(ThreadEngineContext).engine
}

export function useThreadSession(): string {
  return useContext(ThreadEngineContext).sessionId
}
