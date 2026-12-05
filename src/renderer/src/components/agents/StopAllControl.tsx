// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { SessionTask } from '../../store/types'
import { isTaskLive } from '../../tasks/task-status'
import { trace } from '../lib/trace'
import { useConfirmKeys } from '../lib/overlay/useConfirmKeys'
import { useDismiss } from '../lib/overlay/useDismiss'
import { keyText } from '../lib/chords'

const log = trace('tasks')

export function StopTaskButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="stop-task" onClick={onClick} data-tip="Stop task">
      <span className="sq" aria-hidden="true" />
      Stop
    </button>
  )
}

export function StopAllControl({
  tasks,
  where,
  onStopAll,
  lead,
  children
}: {
  tasks: Record<string, SessionTask> | undefined
  where: 'roster' | 'detail'
  onStopAll: () => void
  lead?: ReactNode
  children?: ReactNode
}) {
  const [confirming, setConfirming] = useState(false)
  const footRef = useRef<HTMLDivElement>(null)
  const armRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  useDismiss(confirming, footRef, () => setConfirming(false))
  useConfirmKeys(footRef, false)

  const n = Object.values(tasks ?? {}).filter(isTaskLive).length
  const verb = `Stop ${n} task${n === 1 ? '' : 's'}`

  useLayoutEffect(() => {
    const pop = popRef.current
    if (!pop) return
    pop.style.setProperty('--at', `${armRef.current?.offsetLeft ?? 0}px`)
    pop.style.setProperty('--w', `${pop.offsetWidth}px`)
  }, [confirming, verb])

  const commit = (): void => {
    log(`${where}.stopAll`, { n })
    setConfirming(false)
    onStopAll()
  }

  return (
    <div className="bt-stopfoot" ref={footRef}>
      {lead}
      <button
        ref={armRef}
        className="stop-all"
        aria-haspopup="dialog"
        aria-expanded={confirming}
        onClick={() => setConfirming((v) => !v)}
      >
        <span className="sq" aria-hidden="true" />
        {verb}
      </button>
      {children}
      {confirming && (
        <div className="stop-pop confirm" role="dialog" aria-label="Stop all running tasks" ref={popRef} tabIndex={-1}>
          <div className="sc-q">
            <b>{verb}?</b>
          </div>
          <div className="sc-acts">
            <button className="btn default sc-cancel" autoFocus onClick={() => setConfirming(false)}>
              Cancel <span className="key">{keyText({ key: 'Escape' })}</span>
            </button>
            <button className="btn danger sc-go" onClick={commit}>
              {verb}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
