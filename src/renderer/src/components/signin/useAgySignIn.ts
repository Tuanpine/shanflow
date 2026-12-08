// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { AGY_INSTALL_FAILED } from '@shared/protocol'
import { useStore } from '../../store'
import { disposeHost, onTermExit, type TermGrid } from '../dock/terminal/termHosts'
import { sheetProjectId } from './useAgyTerminalRun'
import { useSignInAttempt } from './useSignInAttempt'

export type AgyStep =
  | { at: 'before' }
  | { at: 'starting' }
  | { at: 'installing' | 'signing-in' | 'ended' | 'install-failed'; terminalId: string; grid: TermGrid }

export interface AgySignIn {
  step: AgyStep
  start(): void
  run(grid: TermGrid): void
  cancel(): void
  manual: boolean
  toggleManual(): void
}

export function useAgySignIn(): AgySignIn {
  const [step, setStep] = useState<AgyStep>({ at: 'before' })
  const [manual, setManual] = useState(false)
  const loadEngineAuth = useStore((s) => s.loadEngineAuth)
  const attempt = useSignInAttempt(() => useStore.getState().engineAuth.antigravity?.state === 'ready')
  const running = useRef<string | null>(null)
  const pending = useRef<'probing' | 'spawning' | null>(null)

  const end = (): void => {
    pending.current = null
    const id = running.current
    running.current = null
    if (id === null) return
    void window.api.closeTerminal(id)
    disposeHost(id)
  }
  useEffect(() => end, [])

  const terminalId = 'terminalId' in step ? step.terminalId : null
  useEffect(() => {
    if (terminalId === null) return
    return onTermExit(terminalId, (code) => {
      if (code === AGY_INSTALL_FAILED) {
        attempt.end('install-failed')
        return setStep((s) => ('terminalId' in s ? { ...s, at: 'install-failed' } : s))
      }
      void loadEngineAuth('restart', 'antigravity').then(() => {
        const ready = useStore.getState().engineAuth.antigravity?.state === 'ready'
        attempt.end(ready ? 'ok' : 'failed')
        if (!ready) setStep((s) => ('terminalId' in s ? { ...s, at: 'ended' } : s))
      })
    })
  }, [terminalId, loadEngineAuth])

  return {
    step,
    manual,
    toggleManual: () => setManual(!manual),
    start: () => {
      attempt.start('agy-sign-in')
      end()
      pending.current = 'probing'
      setStep({ at: 'starting' })
    },
    run: (grid) => {
      if (pending.current !== 'probing') return
      pending.current = 'spawning'
      const installing = useStore.getState().engineAuth.antigravity?.state === 'missing'
      void window.api.startAgySignInTerminal(grid, 'login', sheetProjectId()).then((res) => {
        const cancelled = pending.current !== 'spawning'
        pending.current = null
        if (!('terminalId' in res)) {
          attempt.end('failed')
          setStep({ at: 'before' })
          return setManual(true)
        }
        if (cancelled) return void window.api.closeTerminal(res.terminalId)
        running.current = res.terminalId
        setStep({ at: installing ? 'installing' : 'signing-in', terminalId: res.terminalId, grid })
      })
    },
    cancel: () => {
      attempt.end('cancelled')
      end()
      setStep({ at: 'before' })
    }
  }
}
