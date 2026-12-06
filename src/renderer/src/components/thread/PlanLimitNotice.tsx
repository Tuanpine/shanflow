// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactElement } from 'react'
import { ENGINE_NAME, carryTargets } from '@shared/engines'
import { useStore, type ThreadItem } from '../../store'
import { ENGINE_MARK } from '../icons'
import { engineAvailable } from '../composer/engine-models'
import { focusComposer } from '../lib/composerRecovery'
import { useThreadEngine, useThreadSession } from './thread-engine'

function isLatestTurn(items: ThreadItem[] | undefined, id: string): boolean {
  return items?.findLast((it) => it.role === 'user' || it.id === id)?.id === id
}

export function PlanLimitNotice({ id, children }: { id: string; children: ReactElement }) {
  const sessionId = useThreadSession()
  const engine = useThreadEngine()
  const other = useStore((s) => carryTargets(engine).find((e) => engineAvailable(s, e)))
  const latest = useStore((s) => isLatestTurn(s.threads[sessionId], id))
  const forkActive = useStore((s) => s.forkActive)
  const forking = useStore((s) => s.forking)
  if (other === undefined || !latest) return children
  const Mark = ENGINE_MARK[other]
  const go = (): void => void forkActive(other).then(() => requestAnimationFrame(focusComposer))
  return (
    <>
      {children}
      <button type="button" className="go-other" disabled={forking} onClick={go}>
        <Mark className={`eng-mark ${other}`} aria-hidden="true" />
        Continue on {ENGINE_NAME[other]}
      </button>
    </>
  )
}
