// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SteerTraits } from '@shared/protocol'
import { isCodexSession } from '@shared/codex'
import type { State } from './types'

const CLAUDE_USUAL: SteerTraits = { lands: 'settle', withdrawable: true }
const CODEX_USUAL: SteerTraits = { lands: 'fold', withdrawable: false }

export function steerTraitsOf(s: State, sid: string): SteerTraits {
  const stated = s.steerTraits[sid]
  if (stated) return stated
  const session = s.sessions.find((x) => x.id === sid)
  return session && isCodexSession(session) ? CODEX_USUAL : CLAUDE_USUAL
}

export function landsAtFold(s: State, sid: string): boolean {
  return steerTraitsOf(s, sid).lands === 'fold'
}
