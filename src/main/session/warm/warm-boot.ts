// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentRun, AgentTurns, ReviveRunParams } from '../../ports'
import type { WarmParkManager } from './warm-park'
import { logger } from '../../platform/logger'

const slog = logger('warm-pool')

export interface WarmBootDeps {
  agent: Pick<AgentTurns, 'reviveRun'>
  warmPark: Pick<WarmParkManager, 'recordFingerprint' | 'stampWarm' | 'park'>
  host: { installDoneChain(sessionId: string, run: AgentRun): void }
}

export interface WarmBootOpts {
  sessionId: string
  model: string
  fingerprint: string
  reviveParams: ReviveRunParams
  isAbandoned: () => boolean
  onError?: () => void
  onAbandon?: () => void
}

export async function bootAndPark(deps: WarmBootDeps, opts: WarmBootOpts): Promise<AgentRun | null> {
  const { sessionId, model, fingerprint, reviveParams, isAbandoned, onError, onAbandon } = opts
  const { run, ready } = deps.agent.reviveRun(reviveParams)
  try {
    await ready
  } catch (e) {
    slog.error(`[${sessionId.slice(0, 8)}] warm boot failed: ${e instanceof Error ? e.message : String(e)}`)
    onError?.()
    run.kill()
    return null
  }
  if (isAbandoned()) {
    slog.info(`[${sessionId.slice(0, 8)}] warm boot superseded/deleted mid-flight — killing, not parking`)
    onAbandon?.()
    run.kill()
    return null
  }
  deps.warmPark.recordFingerprint(sessionId, fingerprint)
  deps.warmPark.stampWarm(sessionId, { model, fingerprint, at: Date.now() })
  deps.warmPark.park(sessionId, run)
  deps.host.installDoneChain(sessionId, run)
  return run
}
