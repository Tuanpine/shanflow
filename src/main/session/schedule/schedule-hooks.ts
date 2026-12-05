// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import type { Ports, SessionStore } from '../../ports'
import type { GateRegistry } from '../gates/gate-registry'
import type { Lineage } from '../lineage/lineage-wiring'
import type { SessionReads } from '../session-reads'
import type { TurnEvents } from '../turn/turn-events'
import { subscribeRunReporter, turnGist } from './run-reporter'
import type { ScheduleCoreRef } from './schedule-core'

export interface ScheduleHookDeps {
  ports: Pick<Ports, 'sessionStore'>
  gates: Pick<GateRegistry, 'unattended'>
  lineage: Pick<Lineage, 'outcomes'>
  reads: Pick<SessionReads, 'getHistory'>
  scheduleCore: ScheduleCoreRef
  emit: (event: AgentEvent) => void
}

export function subscribeScheduleHooks(events: TurnEvents, deps: ScheduleHookDeps): void {
  const sessions = deps.ports.sessionStore
  events.on('userPrompted', (id) => {
    deps.gates.unattended.clear(id)
    if (markRunContinued(sessions, id)) deps.emit({ type: 'sessions.refreshed' })
  })
  const gist = turnGist((id, opts) => deps.reads.getHistory(id, opts))
  subscribeRunReporter(events, { sessions, outcomes: deps.lineage.outcomes, gist, core: deps.scheduleCore })
}

export function markRunContinued(sessions: Pick<SessionStore, 'getSession' | 'upsertSession'>, sessionId: string): boolean {
  const session = sessions.getSession(sessionId)
  const run = session?.scheduledRun
  if (!session || !run || run.continued) return false
  session.scheduledRun = { ...run, continued: true }
  sessions.upsertSession(session)
  return true
}
