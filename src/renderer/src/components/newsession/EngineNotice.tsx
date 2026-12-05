// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import type { EngineState } from '@shared/protocol'
import { useStore } from '../../store'
import { checkKindFor } from '../engines/engine-copy'
import { trace } from '../lib/trace'
import './engine-tiles.css'

const log = trace('app')

const SIGN_IN_POLL_MS = 3_000
const FOCUS_STATES: ReadonlySet<EngineState> = new Set(['signed-out', 'unknown'])
const POLL_STATES: ReadonlySet<EngineState> = new Set(['signed-out'])

export function useEngineRecheck(poll: boolean, active = true): void {
  const loadEngineAuth = useStore((s) => s.loadEngineAuth)
  useEffect(() => {
    if (!active) return
    const readWhen = (states: ReadonlySet<EngineState>) => (): void => {
      const state = useStore.getState().engineAuth.codex?.state
      if (state !== undefined && states.has(state)) void loadEngineAuth('read')
    }
    const onFocus = readWhen(FOCUS_STATES)
    window.addEventListener('focus', onFocus)
    const timer = poll ? setInterval(readWhen(POLL_STATES), SIGN_IN_POLL_MS) : undefined
    return () => {
      window.removeEventListener('focus', onFocus)
      clearInterval(timer)
    }
  }, [loadEngineAuth, poll, active])
}

export function EngineCopy({ text, className }: { text: string; className?: string }) {
  const parts = text.split('`').map((part, i) => (i % 2 === 1 ? <code key={i}>{part}</code> : part))
  return <span className={className ? `eng-copy ${className}` : 'eng-copy'}>{parts}</span>
}

export function useCheckAgain(): () => void {
  const checkEngineAgain = useStore((s) => s.checkEngineAgain)
  return () => {
    const state = useStore.getState().engineAuth.codex?.state
    log('engine-check', { state })
    void checkEngineAgain(checkKindFor(state))
  }
}
