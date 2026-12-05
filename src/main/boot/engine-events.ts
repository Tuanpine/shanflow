// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, AgentEvent, EngineAuth } from '@shared/protocol'
import type { CodexEnginePort, EngineLimitFeed, EngineMcpRoster, UsageCounter } from '../ports'
import type { NearLimitMonitor } from '../session/plan/near-limit-monitor'
import { engineBatch, engineWall } from '../session/plan/engine-limit-readings'
import type { ProjectAdmin } from '../session/project-admin'
import type { SignedIn } from '../analytics/signed-in'

export type EngineLimitSink = Pick<NearLimitMonitor, 'onReadings' | 'onWall'>

export function wireEngineEvents(
  engine: Pick<CodexEnginePort, 'onAuthChanged'> & EngineLimitFeed,
  emit: (e: AgentEvent) => void,
  nearLimit?: EngineLimitSink,
  imports?: Pick<ProjectAdmin, 'onEngineAvailable'>
): void {
  let available = false
  engine.onAuthChanged((auth) => {
    emit({ type: 'engine.auth', auth })
    if (available || auth.state !== 'ready') return
    available = true
    imports?.onEngineAvailable()
  })
  engine.onLimits((limits) => {
    emit({ type: 'engine.limits', limits })
    nearLimit?.onReadings(engineBatch(limits))
  })
  if (nearLimit) engine.onPlanWall((ws) => nearLimit.onWall(engineWall('codex', ws)))
}

export function countEngineAuth(engine: Pick<CodexEnginePort, 'onAuthChanged'>, usage: UsageCounter, signedIn: SignedIn): void {
  let last: EngineAuth['state'] | undefined
  engine.onAuthChanged((auth) => {
    if (auth.state === 'cant-start' && last !== 'cant-start') usage.count('engine.startFailed', { engine: 'codex' })
    if (auth.state === 'ready') signedIn('codex')
    last = auth.state
  })
}

export function wireMcpRosterEvents(
  rosters: Partial<Record<AgentEngine, EngineMcpRoster>> | undefined,
  codex: Pick<CodexEnginePort, 'onAuthChanged'>,
  emit: (e: AgentEvent) => void
): void {
  for (const roster of Object.values(rosters ?? {})) roster.onChange(() => emit({ type: 'mcp.rosterChanged' }))
  codex.onAuthChanged((auth) => {
    if (auth.state === 'ready') rosters?.codex?.preload()
  })
}
