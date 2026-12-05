// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionStatus } from '@shared/protocol'

export type BaseActivity = 'idle' | 'running' | 'stopped' | 'error'

export type TurnSource = 'app' | 'steer' | 'resume' | 'self-started'

export type GateKind =
  | 'permission'
  | 'plan'
  | 'question'
  | 'elicitation'
  | 'msg-disambiguate'
  | 'msg-confirm'
  | 'start-session'
  | 'schedule'

export class StatusMachine {
  private baseActivity: BaseActivity = 'idle'
  private readonly openGates = new Map<string, GateKind>()
  private readonly asks = new Map<string, string>()

  public get base(): BaseActivity {
    return this.baseActivity
  }

  public turnAnnounced(): void {
    this.baseActivity = 'running'
  }

  public turnSettled(terminal: 'idle' | 'stopped'): void {
    this.baseActivity = terminal
  }

  public failed(): void {
    this.baseActivity = 'error'
  }

  public gateOpened(gateId: string, kind: GateKind, ask?: string): void {
    this.openGates.set(gateId, kind)
    if (ask) this.asks.set(gateId, ask)
  }

  public gateSettled(gateId: string): void {
    this.openGates.delete(gateId)
    this.asks.delete(gateId)
  }

  public ask(): string | undefined {
    for (const kind of this.openGates.values()) {
      if (kind === 'permission' || kind === 'plan') return undefined
    }
    return this.asks.values().next().value
  }

  public projectedStatus(): SessionStatus {
    if (this.openGates.size === 0) return this.baseActivity
    return this.awaitsOnlyQuestions() ? 'awaiting-input' : 'awaiting-permission'
  }

  private awaitsOnlyQuestions(): boolean {
    for (const kind of this.openGates.values()) {
      if (kind !== 'question' && kind !== 'elicitation') return false
    }
    return true
  }
}
