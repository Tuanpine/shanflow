// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Ports } from '../../ports'
import type { TurnConfigResolver } from './turn-config'
import type { TurnSeams } from './turn-seams'
import type { TurnEvents } from './turn-events'
import type { IllegalTransition } from './turn-lifecycle'
import { CompactionWindowResolver } from '../compact/compaction-window'
import { RunRegistry } from '../run-registry'
import { RunStatus } from '../run-status'
import { WarmParkManager } from '../warm/warm-park'
import { WarmPoolSpawner } from '../warm/warm-pool-spawner'
import { IdleParkController } from '../warm/idle-park'
import { TurnRunner } from './turn-runner'
import { TurnDispatcher } from './turn-dispatch'
import { StopFlow } from './stop-flow'
import { StopUnsend } from './stop-unsend'
import { AutoTitleController } from './turn-title'
import { RunCallbackFactory } from './run-callbacks'
import { PromptMirror } from '../remote-sync/prompt-mirror'
import { wireGateHandOff } from './gate-handoff'
import { EnteredWorktrees } from '../entered-worktree'
import { CrossAgents } from '../cross-agent/cross-agents'
import { wakeWithResult } from '../cross-agent/result-wake'
import { EngineGate } from '../lineage/engine-gate'
import { logger } from '../../platform/logger'

const elog = logger('turn-engine')

function reportIllegalTransition(t: IllegalTransition): void {
  const msg = `[${t.sessionId.slice(0, 8)}] illegal turn-lifecycle transition: ${t.from} --${t.event}-->`
  elog.error(msg)
  if (process.env.TURN_LIFECYCLE_STRICT === '1') throw new Error(msg)
}

export interface TurnEngineState {
  compaction: CompactionWindowResolver
  registry: RunRegistry
  warmPark: WarmParkManager
  status: RunStatus
}

export interface TurnEngineParts {
  spawner: WarmPoolSpawner
  idlePark: IdleParkController
  runner: TurnRunner
  dispatch: TurnDispatcher
  stops: StopFlow
  mirror: PromptMirror
  crossAgents: CrossAgents
}

export function buildTurnEngineState(ports: Ports, config: TurnConfigResolver, events: TurnEvents): TurnEngineState {
  const compaction = new CompactionWindowResolver(ports, config)
  const registry = new RunRegistry(reportIllegalTransition, (id) => events.publish('stopHoldChanged', id))
  const warmPark = new WarmParkManager(ports, config, {
    isRunning: (id) => registry.isRunning(id),
    clearTurnCtx: (id) => registry.deleteCtx(id),
    notifyWarmth: () => events.publish('warmthChanged')
  })
  const status = new RunStatus(registry, warmPark)
  return { compaction, registry, warmPark, status }
}

export function buildTurnEngineCollaborators(
  state: TurnEngineState,
  ports: Ports,
  config: TurnConfigResolver,
  seams: TurnSeams
): TurnEngineParts {
  const { compaction, registry, warmPark } = state
  const idlePark = new IdleParkController(registry, warmPark, seams)
  const titles = new AutoTitleController(ports, warmPark, seams)
  const unsend = new StopUnsend(ports, warmPark, (id) => titles.forgetSession(id), seams.emit)
  const crossAgents = new CrossAgents(ports, new EngineGate(ports), {
    emit: seams.emit,
    asks: (id) => registry.ctx(id)?.asks ?? [],
    wake: (id, prompt, wake) =>
      wakeWithResult({ ports, runs: registry, pushSteer: (s, p) => dispatch.pushSteer(s, p), runTurn: (req) => runner.runTurn(req) }, id, prompt, wake)
  })
  const callbacks = new RunCallbackFactory(ports, config, seams, { registry, warmPark, compaction, idlePark, unsend, crossAgents })
  for (const server of callbacks.appTools) ports.appTools?.serve(server)
  const spawner = new WarmPoolSpawner(
    ports,
    config,
    { warmPark, compaction, callbacks },
    {
      isRunning: (id) => registry.isRunning(id),
      runCount: () => registry.runCount(),
      installDoneChain: (id, run) => runner.installDoneChain(id, run)
    }
  )
  const runnerParts = { registry, warmPark, spawner, compaction, idlePark, titles, callbacks }
  const runner = new TurnRunner(ports, config, runnerParts, seams)
  warmPark.attachTurnStarter({
    runTurn: (id, prompt, perCall) => {
      runner.runTurn({ sessionId: id, prompt, perCall })
      seams.emit({ type: 'compaction.run', sessionId: id })
    }
  })
  const mirror = new PromptMirror(ports)
  const dispatch = new TurnDispatcher(ports, config, { registry, spawner, compaction, runner, mirror }, seams)
  const stops = new StopFlow(
    { registry, warmPark, spawner, compaction, idlePark, unsend, titles, sessions: ports.sessionStore, usage: ports.usage },
    seams
  )
  seams.events.on('gateSettled', (id) => idlePark.onGateSettled(id))
  seams.events.on('gateCancelled', (id) => idlePark.onGateSettled(id))
  wireGateHandOff(seams.events, warmPark, seams.gates)
  const entered = new EnteredWorktrees({ ...ports, emit: seams.emit })
  seams.events.on('worktreeMoved', (id, to) => entered.move(id, to))
  seams.events.on('userPrompted', (id) => {
    warmPark.keepAfterCompact(id)
    void entered.leaveIfGone(id)
  })
  seams.events.on('agentEvent', (e) => {
    if (e.type === 'rate.limit') warmPark.notePlanLimit(e.status, e.resetsAt)
  })
  return { spawner, idlePark, runner, dispatch, stops, mirror, crossAgents }
}
