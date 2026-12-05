// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentRun, SteerControl } from '../../ports'

interface RunSlot {
  liveRun(sessionId: string): AgentRun | undefined
  isStopped(sessionId: string): boolean
}

export function liveSteering(runs: RunSlot, sessionId: string): SteerControl | undefined {
  return runs.isStopped(sessionId) ? undefined : runs.liveRun(sessionId)?.steering
}
