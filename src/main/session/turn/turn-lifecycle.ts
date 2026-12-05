// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type TurnState = 'idle' | 'running' | 'deferring' | 'stopping' | 'stopped'

export type TurnLifecycleEvent = 'start' | 'steer' | 'stop' | 'defer' | 'settle' | 'detach' | 'resume'

export const TURN_STATES: readonly TurnState[] = ['idle', 'running', 'deferring', 'stopping', 'stopped']

export const TURN_LIFECYCLE_EVENTS: readonly TurnLifecycleEvent[] = [
  'start',
  'steer',
  'stop',
  'defer',
  'settle',
  'detach',
  'resume'
]

const TABLE: Record<TurnState, Partial<Record<TurnLifecycleEvent, TurnState>>> = {
  idle: { start: 'running', stop: 'idle', detach: 'idle' },
  running: { steer: 'running', stop: 'stopping', defer: 'deferring', settle: 'idle', detach: 'idle' },
  deferring: { steer: 'running', stop: 'stopping', defer: 'deferring', settle: 'idle', detach: 'idle' },
  stopping: { steer: 'stopping', stop: 'stopping', defer: 'stopping', settle: 'stopped', detach: 'idle' },
  stopped: { start: 'running', stop: 'stopped', detach: 'idle', resume: 'idle' }
}

export function transition(state: TurnState, event: TurnLifecycleEvent): TurnState | null {
  return TABLE[state][event] ?? null
}

export function isActiveTurn(state: TurnState): boolean {
  return state === 'running' || state === 'deferring' || state === 'stopping'
}

export function isStoppedState(state: TurnState): boolean {
  return state === 'stopping' || state === 'stopped'
}

export interface IllegalTransition {
  readonly sessionId: string
  readonly from: TurnState
  readonly event: TurnLifecycleEvent
}

export class TurnLifecycles {
  private readonly states = new Map<string, TurnState>()

  public constructor(private readonly onIllegal?: (t: IllegalTransition) => void) {}

  public stateOf(sessionId: string): TurnState {
    return this.states.get(sessionId) ?? 'idle'
  }

  public isStopped(sessionId: string): boolean {
    return isStoppedState(this.stateOf(sessionId))
  }

  public isActive(sessionId: string): boolean {
    return isActiveTurn(this.stateOf(sessionId))
  }

  public advance(sessionId: string, event: TurnLifecycleEvent): TurnState {
    const from = this.stateOf(sessionId)
    const next = transition(from, event)
    if (next === null) {
      this.onIllegal?.({ sessionId, from, event })
      return from
    }
    if (next === 'idle') this.states.delete(sessionId)
    else this.states.set(sessionId, next)
    return next
  }

  public forget(sessionId: string): void {
    this.states.delete(sessionId)
  }

  public clear(): void {
    this.states.clear()
  }
}
