// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { AGY_LOGOUT_CMD } from '@shared/antigravity'
import type { EngineState } from '@shared/protocol'
import type { SignInTerminal } from '../../ports'
import { sleep } from './stop'

export interface SignOutTimings {
  pollMs: number
  quietMs: number
  maxWaitMs: number
  answerMs: number
  enterMs: number
  checkEveryMs: number
  checks: number
}

export const SIGN_OUT_TIMINGS: SignOutTimings = { pollMs: 250, quietMs: 1500, maxWaitMs: 15_000, answerMs: 120_000, enterMs: 300, checkEveryMs: 2500, checks: 8 }

export type SignOutOutcome = 'signed-out' | 'still-signed-in' | 'unanswered' | 'closed'

const ASKS_TRUST = /\btrust/i

export async function typeSignOut(term: SignInTerminal, check: () => Promise<EngineState>, t: SignOutTimings = SIGN_OUT_TIMINGS): Promise<SignOutOutcome> {
  let screen = await settled(term, t)
  for (let waited = screen.tookMs; screen.shown !== null && ASKS_TRUST.test(screen.shown) && waited < t.answerMs; waited += screen.tookMs) {
    screen = await settled(term, t)
  }
  if (screen.shown === null) return 'closed'
  if (ASKS_TRUST.test(screen.shown)) return 'unanswered'
  term.type(AGY_LOGOUT_CMD)
  await sleep(t.enterMs)
  term.type('\r')
  for (let i = 0; i < t.checks; i++) {
    await sleep(t.checkEveryMs)
    if (term.shown() === null) return 'closed'
    if ((await check()) === 'signed-out') return 'signed-out'
  }
  return 'still-signed-in'
}

async function settled(term: SignInTerminal, t: SignOutTimings): Promise<{ shown: string | null; tookMs: number }> {
  let last = ''
  let still = 0
  let took = 0
  while (took < t.maxWaitMs) {
    await sleep(t.pollMs)
    took += t.pollMs
    const shown = term.shown()
    if (shown === null) return { shown, tookMs: took }
    still = shown && shown === last ? still + t.pollMs : 0
    last = shown
    if (still >= t.quietMs) return { shown, tookMs: took }
  }
  return { shown: last, tookMs: took }
}
