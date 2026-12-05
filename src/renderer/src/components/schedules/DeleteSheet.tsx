// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef } from 'react'
import { keyText } from '../lib/chords'
import { onEscape } from '../lib/overlay/escape'
import { useConfirmKeys } from '../lib/overlay/useConfirmKeys'
import { useReturnFocus } from './focus'

export function DeleteSheet({ name, onDelete, onCancel }: { name: string; onDelete: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useReturnFocus()
  useConfirmKeys(ref, true)
  const title = `Delete “${name}”?`
  return (
    <div className="exit-scrim" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div
        ref={ref}
        className="sheet sch-del"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={onEscape(onCancel)}
      >
        <div className="sheet-head">
          <b>{title}</b>
        </div>
        <div className="sheet-actions">
          <button type="button" className="btn default" autoFocus onClick={onCancel}>
            Keep it <span className="key">{keyText({ key: 'Escape' })}</span>
          </button>
          <button type="button" className="btn danger" data-tip="Its runs are kept" onClick={onDelete}>
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}
