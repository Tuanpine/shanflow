// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, type ReactNode } from 'react'
import { keyText } from '../lib/chords'
import { onEscape } from '../lib/overlay/escape'
import { useConfirmKeys } from '../lib/overlay/useConfirmKeys'

export function SheetFrame({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useConfirmKeys(ref, true)
  return (
    <div className="exit-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={wide ? 'sheet si wide' : 'sheet si'} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onKeyDown={onEscape(onClose)}>
        <div className="sheet-head">
          <b>{title}</b>
        </div>
        {children}
      </div>
    </div>
  )
}

export function CloseButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="btn" onClick={onClick}>
      {label}
      <span className="key">{keyText({ key: 'Escape' })}</span>
    </button>
  )
}
