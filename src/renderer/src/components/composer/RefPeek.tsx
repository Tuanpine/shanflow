// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import type { ComposerBlock } from '../../store/types'
import { refLabel } from './tokens'
import { Image, QuoteMark } from '../icons'
import { useDismiss } from '../lib/overlay/useDismiss'
import { ESC, ownKeyTip } from '../lib/keyHint'
import { Dot, FactGap } from '../lib/FactDot'

export const RefGlyph = ({ kind }: { kind: ComposerBlock['kind'] }) => (kind === 'quote' ? <QuoteMark /> : <Image />)

export function RefPeek({
  block,
  editable,
  onChange,
  onUnfold,
  onClose
}: {
  block: ComposerBlock
  editable: boolean
  onChange: (id: string, text: string) => void
  onUnfold: (id: string) => void
  onClose: () => void
}) {
  const body = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const media = block.media
  const quote = block.kind === 'quote'
  const canEdit = editable && block.kind === 'paste'

  useDismiss(true, frame, onClose)

  useEffect(() => {
    const el = body.current
    if (!el || block.kind === 'media') return
    el.textContent = block.text
    if (canEdit) el.focus()
  }, [block.id])

  if (quote)
    return (
      <div ref={frame} className="ref-peek quote" role="dialog" aria-label="Quoted text">
        <blockquote className="pc-quote">
          <span className="q-text">{block.text}</span>
        </blockquote>
      </div>
    )
  const { glyph, slot, count } = refLabel(block)
  return (
    <div ref={frame} className={`ref-peek${media ? ' media' : ''}`}>
      <div className="pk-head">
        <span className="pk-g">{glyph ?? <RefGlyph kind={block.kind} />}</span>
        <span className="pk-slot">{slot}</span>
        <span className="count">
          {count && (
            <>
              <Dot />
              <FactGap />
              {count.replace(/^· /, '')}
            </>
          )}
        </span>
        {canEdit && (
          <button
            className="pk-act"
            onClick={() => onUnfold(block.id)}
          >
            Unfold
          </button>
        )}
        <button className="pk-x" data-tip="Close" {...ownKeyTip(ESC)} aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      {media ? (
        <div className="pk-body media">
          <img className="pk-img" src={`data:${media.mediaType};base64,${media.data}`} alt={slot} />
        </div>
      ) : (
        <div
          ref={body}
          className="pk-body"
          contentEditable={canEdit ? 'plaintext-only' : false}
          suppressContentEditableWarning
          role={canEdit ? 'textbox' : undefined}
          aria-multiline={canEdit ? true : undefined}
          aria-label={canEdit ? 'Pasted text' : undefined}
          aria-readonly={canEdit ? undefined : true}
          onInput={(e) => onChange(block.id, e.currentTarget.textContent ?? '')}
        />
      )}
    </div>
  )
}
