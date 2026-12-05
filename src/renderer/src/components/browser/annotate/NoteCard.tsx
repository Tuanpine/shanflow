// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef } from 'react'
import { useStore } from '../state/bound'
import { useDismiss } from '../../lib/overlay/useDismiss'
import { TrashGlyph } from './annotIcons'
import type { PageMark } from './marks'
import { TagLabel } from './TagLabel'

export function NoteCard(props: { mark: PageMark; n: number; at: { left: number; top: number } }): React.JSX.Element {
  const { mark, n, at } = props
  const ref = useRef<HTMLDivElement>(null)
  const s = useStore.getState
  useDismiss(true, ref, () => s().openNote(null))
  return (
    <div className="an-card" role="dialog" aria-label="Note" ref={ref} style={at}>
      <div className="hd">
        <span className="no">{n}</span>
        <span className="what">
          <TagLabel mark={mark} />
        </span>
        <button className="ico-btn" data-tip="Remove mark" aria-label="Remove this mark" onClick={() => s().removeMark(mark.id)}>
          <TrashGlyph />
        </button>
      </div>
      <textarea
        autoFocus
        placeholder="Add a note"
        aria-label="Note"
        value={mark.note}
        onChange={(e) => s().setMarkNote(mark.id, e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
          e.preventDefault()
          s().openNote(null)
        }}
      />
    </div>
  )
}
