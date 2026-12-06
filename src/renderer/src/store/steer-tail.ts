// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SteerTraits } from '@shared/protocol'
import { capsOf } from '@shared/engines'
import { sessionEngineOf } from './context-window'
import type { State } from './types'

export function steerTraitsOf(s: State, sid: string): SteerTraits {
  const stated = s.steerTraits[sid]
  return stated ?? capsOf(sessionEngineOf(s, sid)).steer
}

export function landsAtFold(s: State, sid: string): boolean {
  return steerTraitsOf(s, sid).lands === 'fold'
}
