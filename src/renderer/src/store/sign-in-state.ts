// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, FailureKind } from '@shared/protocol'
import { codexSignInKind, type CodexSignInKind } from '@shared/sign-in-title'
import type { State, ThreadItem } from './types'

export const claudeSignedOut = (s: Pick<State, 'claudeSignedIn' | 'authError'>): boolean =>
  s.claudeSignedIn === false || !!s.authError

export const claudeNeedsSetUp = (s: Pick<State, 'claudeSignedIn' | 'authError' | 'claudeCodeInstalled'>): boolean =>
  claudeSignedOut(s) && !s.claudeCodeInstalled

export function signInNeed(
  s: Pick<State, 'claudeSignedIn' | 'authError' | 'claudeCodeInstalled' | 'engineAuth'>,
  engine: AgentEngine
): 'set-up' | 'sign-in' {
  const state = s.engineAuth.codex?.state
  const missing = engine === 'claude' ? claudeNeedsSetUp(s) : state === 'missing' || state === 'unsupported'
  return missing ? 'set-up' : 'sign-in'
}

export const codexKeyTurnedDown = (s: Pick<State, 'codexKeyRejected' | 'engineAuth'>): boolean =>
  s.engineAuth.codex?.account === 'apiKey' && (s.codexKeyRejected || s.engineAuth.codex.state === 'rejected')

export type SignInCardKind = 'claude' | CodexSignInKind

export function signInCardKind(engine: AgentEngine, message: string, s: Pick<State, 'engineAuth'>): SignInCardKind | null {
  return engine === 'claude' ? 'claude' : codexSignInKind(message, s.engineAuth.codex?.account === 'apiKey')
}

export function liveSignInCard(
  thread: readonly ThreadItem[] | undefined,
  isCard: (message: string) => boolean = () => true,
  failure: FailureKind = 'auth'
): string | null {
  for (const it of [...(thread ?? [])].reverse()) {
    if (it.role === 'user') return null
    if (it.role === 'notice' && it.live && it.notice.kind === 'failed' && it.notice.failure === failure) {
      return isCard(it.notice.message) ? it.id : null
    }
  }
  return null
}
