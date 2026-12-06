// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, AsideLookup } from '@shared/protocol'
import { isExternalEngine, sessionEngine } from '@shared/engines'
import { externalEngine, type Ports } from '../ports'
import { AsideCoordinator } from './aside-coordinator'
import { AsideForks } from './aside-forks'
import { AsideWebGate } from './aside-web-gate'
import { requireSession } from './session-lookup'
import type { TurnConfigResolver } from './turn/turn-config'
import type { TurnEngine } from './turn/turn-engine'

export interface AsideWiringDeps {
  emit: (event: AgentEvent) => void
  ports: Ports
  engine: TurnEngine
  config: TurnConfigResolver
}

type WebAllowDeps = { ports: Pick<Ports, 'sessionStore' | 'policyStore' | 'savedSites'>; config: Pick<TurnConfigResolver, 'effectiveOptions'> }

export function asideWebAlwaysAllows({ ports, config }: WebAllowDeps, sessionId: string, lookup: AsideLookup): boolean {
  const session = ports.sessionStore.getSession(sessionId)
  if (!session) return false
  if (config.effectiveOptions(session).permissionMode === 'bypass') return true
  if (session.readOnly === 'review') return false
  const tool = lookup.kind === 'search' ? 'WebSearch' : 'WebFetch'
  if (ports.policyStore.findPolicy(session.projectPath, tool)?.decision === 'allow') return true
  return lookup.kind === 'site' && !!ports.savedSites?.has(sessionId, lookup.label)
}

export function buildAsides(deps: AsideWiringDeps): AsideCoordinator {
  const { emit, ports, engine } = deps
  const forks = new AsideForks({
    forkParams: (id) => engine.asideForkParams(id),
    isRunning: (id) => engine.isRunning(id),
    openFork: (params) => ports.agent.openAsideFork?.(params) ?? null
  })
  const web = new AsideWebGate({ alwaysAllows: (id, lookup) => asideWebAlwaysAllows(deps, id, lookup) })
  return new AsideCoordinator(
    {
      runningRun: (id) => engine.liveRun(id),
      parkedRun: (id) => engine.parkedRun(id),
      requireSession: (id) => requireSession(ports, id),
      forkAside: (sessionId, source, ask, stream) => {
        const off = ports.settings.getSettings().suggestNextSteps === false ? { nextStepsOff: true } : {}
        const engine = sessionEngine(requireSession(ports, sessionId))
        const port = isExternalEngine(engine) ? externalEngine(ports, engine) : undefined
        return port?.askAside?.(sessionId, { ...source, ...off }, ask, stream) ?? Promise.resolve(null)
      },
      emit
    },
    { forks, web, records: ports.asideRecords }
  )
}
