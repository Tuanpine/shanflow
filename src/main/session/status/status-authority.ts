// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, SessionStatus } from '@shared/protocol'
import type { SessionStore, TurnStatusReporter } from '../../ports'
import { logger } from '../../platform/logger'
import { stampSessionStatus } from '../session-stamp'
import { StatusMachine, type BaseActivity, type GateKind, type TurnSource } from './status-machine'

const slog = logger('status-authority')

const SESSION_CREATED_STATUS: SessionStatus = 'idle'

export interface StatusFacts {
  turnAnnounced(sessionId: string, source: TurnSource): void
  turnSettled(sessionId: string, terminal: 'idle' | 'stopped'): void
  isRunning(sessionId: string): boolean
  failed(sessionId: string): void
  gateOpened(sessionId: string, gateId: string, kind: GateKind, ask?: string): void
  gateSettled(sessionId: string, gateId: string): void
  release(sessionId: string): void
  reporterFor(sessionId: string): TurnStatusReporter
}

export class StatusAuthority implements StatusFacts {
  private readonly machines = new Map<string, StatusMachine>()
  private readonly lastEmittedStatus = new Map<string, SessionStatus>()

  public constructor(
    private readonly emit: (event: AgentEvent) => void,
    private readonly sessions: Pick<SessionStore, 'getSession' | 'upsertSession'>
  ) {}

  public turnAnnounced(sessionId: string, source: TurnSource): void {
    this.applyFact(sessionId, `announce(${source})`, (machine) => machine.turnAnnounced())
  }

  public turnSettled(sessionId: string, terminal: 'idle' | 'stopped'): void {
    this.applyFact(sessionId, `settle(${terminal})`, (machine) => machine.turnSettled(terminal))
  }

  public isRunning(sessionId: string): boolean {
    return this.machines.get(sessionId)?.base === 'running'
  }

  public failed(sessionId: string): void {
    this.applyFact(sessionId, 'failed', (machine) => machine.failed())
  }

  public gateOpened(sessionId: string, gateId: string, kind: GateKind, ask?: string): void {
    this.applyFact(sessionId, `gate+(${kind})`, (machine) => machine.gateOpened(gateId, kind, ask))
  }

  public gateSettled(sessionId: string, gateId: string): void {
    this.applyFact(sessionId, 'gate-', (machine) => machine.gateSettled(gateId))
  }

  public release(sessionId: string): void {
    this.machines.delete(sessionId)
    this.lastEmittedStatus.delete(sessionId)
  }

  public reporterFor(sessionId: string): TurnStatusReporter {
    return {
      turnAnnounced: (source) => this.turnAnnounced(sessionId, source),
      turnSettled: (terminal) => this.turnSettled(sessionId, terminal)
    }
  }

  private applyFact(sessionId: string, factLabel: string, mutate: (machine: StatusMachine) => void): void {
    const machine = this.machineFor(sessionId)
    const baseBefore = machine.base
    mutate(machine)
    if (machine.base !== baseBefore && isPersistableBase(machine.base)) {
      this.stampStatus(sessionId, machine.base)
    }
    const projected = machine.projectedStatus()
    if (projected === (this.lastEmittedStatus.get(sessionId) ?? SESSION_CREATED_STATUS)) return
    this.lastEmittedStatus.set(sessionId, projected)
    slog.debug(`[${sessionId.slice(0, 8)}] ${factLabel} → ${projected}`)
    const ask = projected === 'awaiting-permission' ? machine.ask() : undefined
    this.emit({ type: 'status', sessionId, status: projected, ...(ask ? { ask } : {}) })
  }

  private machineFor(sessionId: string): StatusMachine {
    let machine = this.machines.get(sessionId)
    if (!machine) {
      machine = new StatusMachine()
      this.machines.set(sessionId, machine)
    }
    return machine
  }

  private stampStatus(sessionId: string, status: 'idle' | 'running' | 'stopped'): void {
    const session = this.sessions.getSession(sessionId)
    if (session) stampSessionStatus(this.sessions, session, status)
  }
}

function isPersistableBase(base: BaseActivity): base is 'idle' | 'running' | 'stopped' {
  return base !== 'error'
}
