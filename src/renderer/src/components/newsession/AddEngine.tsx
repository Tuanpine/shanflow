// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { AgentEngine } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/engines'
import { ENGINE_MARK } from '../icons'
import { ENGINE_NEEDS, STATUS_WORD } from '../engines/engine-copy'
import { usePopFit } from './pop-fit'
import './setup-strip.css'

const ADD = 'Add an engine'

interface Props {
  missing: AgentEngine[]
  onAdd(engine: AgentEngine): void
}

export function AddEngine({ missing, onAdd }: Props) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLSpanElement>(null)
  const plus = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const byKey = useRef(false)
  const items = (): HTMLElement[] => [...wrap.current!.querySelectorAll<HTMLElement>('.eng-pop .m-row')]

  const fit = usePopFit(pop, open)

  useEffect(() => {
    if (!open) return
    if (byKey.current) wrap.current!.querySelector<HTMLElement>('.eng-pop .m-row')?.focus()
    const onDoc = (e: MouseEvent): void => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  const onKey = (e: KeyboardEvent): void => {
    if (!open) return
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (e.key === 'Escape') {
      e.stopPropagation()
      setOpen(false)
      if (document.activeElement === plus.current) plus.current!.blur()
      else plus.current!.focus()
    } else if (step) {
      const list = items()
      const at = list.indexOf(document.activeElement as HTMLElement)
      list[at < 0 ? 0 : Math.min(list.length - 1, Math.max(0, at + step))]!.focus()
    } else return
    e.preventDefault()
  }

  const pick = (engine: AgentEngine): void => {
    setOpen(false)
    onAdd(engine)
  }

  return (
    <span className="eng-add-wrap" ref={wrap} onKeyDown={onKey}>
      <button
        ref={plus}
        type="button"
        className="eng-add"
        aria-label={ADD}
        data-tip={open ? undefined : ADD}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          byKey.current = e.detail === 0
          setOpen(!open)
        }}
      >
        <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" aria-hidden="true">
          <path d="M8 3v10M3 8h10" />
        </svg>
      </button>
      {open && (
        <div ref={pop} className={`ctl-pop pick-pop eng-pop open ${fit.className}`} style={fit.style} role="menu" aria-label={ADD}>
          <div className="bp-lbl">{ADD}</div>
          {missing.map((engine) => {
            const Mark = ENGINE_MARK[engine]
            return (
              <button key={engine} type="button" className="m-row" role="menuitem" aria-label={`Add ${ENGINE_NAME[engine]}`} onClick={() => pick(engine)}>
                <span className="nm">
                  <Mark className="mk" aria-hidden="true" />
                  {ENGINE_NAME[engine]}
                  <span className="val">{STATUS_WORD.missing}</span>
                </span>
                <span className="desc">{ENGINE_NEEDS[engine]}</span>
              </button>
            )
          })}
        </div>
      )}
    </span>
  )
}
