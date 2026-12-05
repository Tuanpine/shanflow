// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentRun } from '../ports'
import type { RunRegistry } from './run-registry'
import type { WarmParkManager } from './warm/warm-park'

export interface RunStatusReader {
  isRunning(sessionId: string): boolean
  isStopped(sessionId: string): boolean
  liveRun(sessionId: string): AgentRun | undefined
  parkedRun(sessionId: string): AgentRun | undefined
  warmHandle(sessionId: string): AgentRun | undefined
  turnTargetHint(sessionId: string): string | undefined
  runningIds(): string[]
  runCount(): number
  parkedSessionIds(): string[]
}

export class RunStatus implements RunStatusReader {
  public constructor(
    private readonly registry: RunRegistry,
    private readonly warmPark: WarmParkManager
  ) {}

  public isRunning(sessionId: string): boolean {
    return this.registry.isRunning(sessionId)
  }

  public isMidTurn(sessionId: string): boolean {
    return this.registry.isRunning(sessionId) || !!this.warmPark.parkedRun(sessionId)?.hasPendingTurns?.()
  }

  public isStopped(sessionId: string): boolean {
    return this.registry.isStopped(sessionId)
  }

  public liveRun(sessionId: string): AgentRun | undefined {
    return this.registry.liveRun(sessionId)
  }

  public parkedRun(sessionId: string): AgentRun | undefined {
    return this.warmPark.parkedRun(sessionId)
  }

  public warmHandle(sessionId: string): AgentRun | undefined {
    return this.registry.liveRun(sessionId) ?? this.warmPark.parkedRun(sessionId)
  }

  public turnTargetHint(sessionId: string): string | undefined {
    return this.registry.target(sessionId)
  }

  public runningIds(): string[] {
    return this.registry.runningIds()
  }

  public runCount(): number {
    return this.registry.runCount()
  }

  public parkedSessionIds(): string[] {
    return this.warmPark.parkedSessionIds()
  }
}
