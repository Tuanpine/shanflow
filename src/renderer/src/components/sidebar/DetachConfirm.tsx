// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Session } from '@shared/protocol'
import { useStore } from '../../store'
import { useDismiss } from '../lib/overlay/useDismiss'
import { useConfirmKeys } from '../lib/overlay/useConfirmKeys'
import { usePinnedAt, type MenuPos } from './RailMenu'
import { trace } from '../lib/trace'
import { keyText } from '../lib/chords'
import { FactDot } from '../lib/FactDot'

const log = trace('sidebar')

export function DetachConfirm({
  child,
  parentTitle,
  at,
  onClose
}: {
  child: Pick<Session, 'id' | 'title'>
  parentTitle?: string | undefined
  at: MenuPos
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  const style = usePinnedAt(ref, at)
  const detachSession = useStore((s) => s.detachSession)
  useDismiss(true, ref, onClose)
  useConfirmKeys(ref, false)

  return createPortal(
    <div
      className="detach-pop confirm"
      ref={ref}
      style={style}
      role="dialog"
      aria-labelledby={`${id}-t`}
      aria-describedby={`${id}-b`}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      <b id={`${id}-t`}>Detach “{child.title}”?</b>
      <p id={`${id}-b`}>
        Stops reporting to {parentTitle ? `“${parentTitle}”` : 'its parent'}
        <FactDot />
        <span className="nw">can’t be undone</span>
      </p>
      <div className="acts">
        <button
          type="button"
          className="btn primary"
          autoFocus
          onClick={() => {
            log('detach', { sessionId: child.id })
            onClose()
            void detachSession(child.id)
          }}
        >
          Detach
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Cancel <span className="key">{keyText({ key: 'Escape' })}</span>
        </button>
      </div>
    </div>,
    document.body
  )
}
