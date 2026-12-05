// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { ClaudeSignInOutcome } from '@shared/protocol'
import { useStore } from '../../store'
import { trace } from '../lib/trace'
import { useSignInAttempt } from './useSignInAttempt'

const log = trace('sign-in')

export type ConsoleFailure = Extract<ClaudeSignInOutcome, { reason: string }>

export type ConsoleStep =
  | { at: 'before' }
  | { at: 'waiting'; link: string | null; badCode: boolean }
  | { at: 'failed'; failure: ConsoleFailure }

export interface ConsoleSignIn {
  step: ConsoleStep
  begin(): void
  showLink(): void
  submitCode(code: string): void
  cancel(): void
}

export function useConsoleSignIn(): ConsoleSignIn {
  const [step, setStep] = useState<ConsoleStep>({ at: 'before' })
  const close = useStore((s) => s.closeSignIn)
  const signedIn = useStore((s) => s.markClaudeSignedIn)
  const waiting = useRef(false)
  const attempt = useSignInAttempt(() => useStore.getState().claudeSignedIn === true)

  useEffect(
    () => () => {
      if (waiting.current) void window.api.cancelClaudeSignIn()
    },
    []
  )

  const begin = (): void => {
    log('console-sign-in-start')
    attempt.start('console')
    waiting.current = true
    setStep({ at: 'waiting', link: null, badCode: false })
    void window.api.startClaudeConsoleSignIn().then((outcome) => {
      waiting.current = false
      log('console-sign-in-end', { ok: outcome.ok, ...('reason' in outcome ? { reason: outcome.reason } : {}) })
      attempt.end(outcome.ok ? 'ok' : 'reason' in outcome ? 'failed' : 'cancelled')
      if (outcome.ok) signedIn()
      else if ('reason' in outcome) setStep({ at: 'failed', failure: outcome })
      else close()
    })
  }

  const showLink = (): void => {
    void window.api.claudeSignInLink().then((link) => setStep((s) => (s.at === 'waiting' ? { ...s, link } : s)))
  }

  const submitCode = (code: string): void => {
    const whole = code.trim().includes('#')
    setStep((s) => (s.at === 'waiting' ? { ...s, badCode: !whole } : s))
    if (whole) void window.api.submitClaudeSignInCode(code)
  }

  const cancel = (): void => {
    if (waiting.current) void window.api.cancelClaudeSignIn()
    else close()
  }

  return { step, begin, showLink, submitCode, cancel }
}
