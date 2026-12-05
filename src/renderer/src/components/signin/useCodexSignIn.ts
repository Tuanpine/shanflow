// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { CodexSignInStart, UsageDimValue } from '@shared/protocol'
import { useStore } from '../../store'
import { trace } from '../lib/trace'
import { useSignInAttempt } from './useSignInAttempt'

const log = trace('sign-in')

export type CodexWay = CodexSignInStart['way']

export type CodexStep =
  | { at: 'before' }
  | { at: 'browser' }
  | { at: 'code'; url: string; code: string }
  | { at: 'sending' }
  | { at: 'unavailable' }
  | { at: 'failed'; message: string; way: CodexWay }

export interface CodexSignIn {
  step: CodexStep
  begin(way: 'chatgpt' | 'device'): void
  submitKey(key: string): void
  retry(): void
  cancel(): void
}

const WAITING_AT: Record<CodexWay, CodexStep> = { chatgpt: { at: 'browser' }, device: { at: 'browser' }, apiKey: { at: 'sending' } }

const USAGE_WAY: Record<CodexSignInStart['way'], UsageDimValue<'way'>> = { chatgpt: 'chatgpt', device: 'device-code', apiKey: 'api-key' }

export function useCodexSignIn(): CodexSignIn {
  const [step, setStep] = useState<CodexStep>({ at: 'before' })
  const close = useStore((s) => s.closeSignIn)
  const signedIn = useStore((s) => s.markCodexSignedIn)
  const run = useRef(0)
  const waiting = useRef(false)
  const attempt = useSignInAttempt(() => useStore.getState().engineAuth.codex?.state === 'ready')

  useEffect(
    () => () => {
      run.current++
      if (waiting.current) void window.api.cancelCodexSignIn()
    },
    []
  )

  const start = async (s: CodexSignInStart): Promise<void> => {
    const id = ++run.current
    const way = s.way
    waiting.current = true
    setStep(WAITING_AT[way])
    log('codex-sign-in-start', { way })
    attempt.start(USAGE_WAY[way])
    const next = await window.api.startCodexSignIn(s)
    if (id !== run.current) return
    if (next.at === 'unavailable' || next.at === 'failed') {
      waiting.current = false
      attempt.end('failed')
      setStep(next.at === 'failed' ? { at: 'failed', message: next.message, way } : next)
      return
    }
    if (next.at === 'browser') window.open(next.url, '_blank')
    if (next.at === 'code') setStep(next)
    const end = await window.api.codexSignInEnd()
    if (id !== run.current) return
    waiting.current = false
    log('codex-sign-in-end', { way, ok: end.ok })
    attempt.end(end.ok ? 'ok' : 'message' in end ? 'failed' : 'cancelled')
    if (end.ok) signedIn()
    else if ('message' in end) setStep({ at: 'failed', message: end.message, way })
    else close()
  }

  const retry = (): void => {
    if (step.at !== 'failed') return
    if (step.way === 'apiKey') setStep({ at: 'before' })
    else void start({ way: step.way })
  }

  return {
    step,
    begin: (way) => void start({ way }),
    submitKey: (key) => void start({ way: 'apiKey', key }),
    retry,
    cancel: close
  }
}
