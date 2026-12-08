// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { CLAUDE_INSTALL_FAILED } from '@shared/protocol'
import { useStore } from '../../store'
import { disposeHost, onTermExit, type TermGrid } from '../dock/terminal/termHosts'
import { useSignInAttempt } from './useSignInAttempt'
import { sheetProjectId } from './useAgyTerminalRun'

export type PlanStep =
  | { at: 'before' }
  | { at: 'starting' }
  | { at: 'installing' | 'signing-in' | 'ended' | 'install-failed'; terminalId: string; grid: TermGrid }

export interface PlanTerminal {
  step: PlanStep
  start(): void
  run(grid: TermGrid): void
  cancel(): void
  manual: boolean
  toggleManual(): void
}

const FOUND_POLL_MS = 1500

export function usePlanTerminal(): PlanTerminal {
  const [step, setStep] = useState<PlanStep>({ at: 'before' })
  const [manual, setManual] = useState(false)
  const installed = useStore((s) => s.claudeCodeInstalled)
  const check = useStore((s) => s.checkClaudeSignIn)
  const attempt = useSignInAttempt(() => useStore.getState().claudeSignedIn === true)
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
      if (code === CLAUDE_INSTALL_FAILED) {
        attempt.end('install-failed')
        return setStep((s) => ('terminalId' in s ? { ...s, at: 'install-failed' } : s))
      }
      void check().then((signedIn) => {
        attempt.end(signedIn === true ? 'ok' : 'failed')
        if (signedIn !== true) setStep((s) => ('terminalId' in s ? { ...s, at: 'ended' } : s))
      })
    })
  }, [terminalId, check])

  const installing = step.at === 'installing'
  useEffect(() => {
    if (!installing) return
    const poll = setInterval(() => {
      void window.api.claudeCodeFound().then((found) => found && setStep((s) => (s.at === 'installing' ? { ...s, at: 'signing-in' } : s)))
    }, FOUND_POLL_MS)
    return () => clearInterval(poll)
  }, [installing])

  return {
    step,
    start: () => {
      attempt.start('claude-code')
      end()
      pending.current = 'probing'
      setStep({ at: 'starting' })
    },
    run: (grid) => {
      if (pending.current !== 'probing') return
      pending.current = 'spawning'
      void window.api.startClaudeSignInTerminal(grid, sheetProjectId()).then((res) => {
        const cancelled = pending.current !== 'spawning'
        pending.current = null
        if (!('terminalId' in res)) {
          attempt.end('failed')
          setStep({ at: 'before' })
          return setManual(true)
        }
        if (cancelled) return void window.api.closeTerminal(res.terminalId)
        running.current = res.terminalId
        setStep({ at: installed ? 'signing-in' : 'installing', terminalId: res.terminalId, grid })
      })
    },
    cancel: () => {
      attempt.end('cancelled')
      end()
      setStep({ at: 'before' })
    },
    manual,
    toggleManual: () => setManual(!manual)
  }
}
