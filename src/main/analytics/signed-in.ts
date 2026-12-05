// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
import type { UsageCounter } from '../ports'

export type SignedIn = (engine: AgentEngine) => void

export function signedInOnce(usage: UsageCounter): SignedIn {
  const counted = new Set<AgentEngine>()
  return (engine) => {
    if (counted.has(engine)) return
    counted.add(engine)
    usage.count('engine.signedIn', { engine })
  }
}
