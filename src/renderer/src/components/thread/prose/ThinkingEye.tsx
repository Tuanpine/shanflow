// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ThinkingDisplay } from '@shared/protocol'
import { docZoom, layoutRect } from '../../../fontScale'
import { useStore } from '../../../store'
import { useDismiss } from '../../lib/overlay/useDismiss'
import { Eye, OkTick } from '../../icons'
import { useThreadSession } from '../thread-engine'

const POSTURES: { v: ThinkingDisplay; label: string }[] = [
  { v: 'hidden', label: 'Hidden' },
  { v: 'collapsed', label: 'Collapsed' },
  { v: 'expanded', label: 'Expanded' }
]

export function useThinkingPosture(): ThinkingDisplay {
  const sessionId = useThreadSession()
  return useStore((s) => s.effectiveOptions(sessionId).thinkingDisplay ?? 'hidden')
}

export function ThinkingEye() {
  const sid = useThreadSession()
  const posture = useThinkingPosture()
  const setSessionOption = useStore((s) => s.setSessionOption)
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState({ top: 0, right: 0 })
  const wrapRef = useRef<HTMLSpanElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  useDismiss(open, [wrapRef, popRef], () => setOpen(false))
  return (
    <span className="think-eye-wrap" ref={wrapRef} onClick={(e) => e.stopPropagation()}>
      <button
        className="think-eye"
        data-tip="Thinking display"
        aria-label="Thinking line display"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={(e) => {
          const r = layoutRect(e.currentTarget)
          setAt({ top: r.bottom + 6, right: innerWidth / docZoom() - r.right })
          setOpen((o) => !o)
        }}
      >
        <Eye />
      </button>
      {open &&
        createPortal(
          <div ref={popRef} className="think-pop" style={at} role="radiogroup" aria-label="Thinking line display">
            {POSTURES.map((p) => (
              <button
                key={p.v}
                className="think-opt"
                role="radio"
                aria-checked={posture === p.v}
                onClick={() => {
                  if (sid) setSessionOption(sid, { thinkingDisplay: p.v })
                  setOpen(false)
                }}
              >
                <OkTick className="ck" />
                <span className="nm">{p.label}</span>
              </button>
            ))}
          </div>,
          document.body
        )}
    </span>
  )
}
