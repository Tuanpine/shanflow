// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type TurnPhase = 'idle' | 'running' | 'awaiting' | 'error'

export interface TurnState {
  phase: TurnPhase
  startedAt: number | null
  outChars: number
  tokens: number
  compacting: boolean
}

export const IDLE_TURN: TurnState = {
  phase: 'idle',
  startedAt: null,
  outChars: 0,
  tokens: 0,
  compacting: false
}

export type TurnEvent =
  | { type: 'started'; at: number }
  | { type: 'status'; status: 'running' | 'awaiting-permission' | 'idle' | 'error' }
  | { type: 'output'; chars: number }
  | { type: 'tokens'; tokens: number }
  | { type: 'compacting'; active: boolean }
  | { type: 'completed'; willContinue?: boolean }
  | { type: 'error' }
  | { type: 'interrupted' }

const PHASE_FOR_STATUS: Record<
  'running' | 'awaiting-permission' | 'idle' | 'error',
  TurnPhase
> = {
  running: 'running',
  'awaiting-permission': 'awaiting',
  idle: 'idle',
  error: 'error'
}

export function turnReducer(state: TurnState, event: TurnEvent): TurnState {
  switch (event.type) {
    case 'started':
      return { phase: 'running', startedAt: event.at, outChars: 0, tokens: 0, compacting: false }
    case 'status':
      return { ...state, phase: PHASE_FOR_STATUS[event.status] }
    case 'output':
      return state.startedAt != null ? { ...state, outChars: state.outChars + event.chars } : state
    case 'tokens':
      return state.startedAt != null ? { ...state, tokens: event.tokens } : state
    case 'compacting':
      return { ...state, compacting: event.active }
    case 'completed':
      return event.willContinue ? state : IDLE_TURN
    case 'error':
      return { ...IDLE_TURN, phase: 'error' }
    case 'interrupted':
      return IDLE_TURN
  }
}

export function isLocalRunning(s: TurnState): boolean {
  return s.startedAt != null
}

export function isBusy(s: TurnState): boolean {
  return s.phase === 'running' || s.phase === 'awaiting'
}

export function elapsedMs(s: TurnState, now: number): number {
  return s.startedAt != null ? Math.max(0, now - s.startedAt) : 0
}
