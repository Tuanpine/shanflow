// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import type { EngineState, ExternalEngine } from '@shared/protocol'
import { EXTERNAL_ENGINES } from '@shared/engines'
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
      const auth = useStore.getState().engineAuth
      if (EXTERNAL_ENGINES.some((e) => states.has(auth[e]?.state ?? 'ready'))) void loadEngineAuth('read')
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

export function useCheckAgain(engine: ExternalEngine = 'codex'): () => void {
  const checkEngineAgain = useStore((s) => s.checkEngineAgain)
  return () => {
    const auth = useStore.getState().engineAuth[engine]
    log('engine-check', { engine, state: auth?.state })
    void checkEngineAgain(checkKindFor(auth?.state, engine), engine)
  }
}
