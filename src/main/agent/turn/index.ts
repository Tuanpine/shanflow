// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { SdkTurn, type ClaudeRunDeps } from './sdk-turn'
import type { AgentRun, ReviveRunParams, StartTurnParams } from '../types'

export type { ClaudeRunDeps }

export function startTurn(params: StartTurnParams, deps: ClaudeRunDeps): AgentRun {
  return new SdkTurn(params, deps).run()
}

export function reviveRun(p: ReviveRunParams, deps: ClaudeRunDeps): { run: AgentRun; ready: Promise<void> } {
  const run = new SdkTurn({ ...p, prompt: '', revive: true }, deps).run()
  return { run, ready: run.ready! }
}
