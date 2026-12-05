// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment } from 'react'
import type { QueueItemView } from '@shared/protocol'
import type { ComposerDoc, DocSeg, QueuedPrompt } from '../../../store/types'
import { Paperclip } from '../../icons'
import { composedToken } from '../prose/composedTokens'
import { plural } from '../../lib/plural'

function attachedNames(doc: ComposerDoc): string[] {
  return [...doc.images.map(() => 'image'), ...doc.files.map((f) => f.name)]
}

function AttachBox({ names, known }: { names: string[]; known: boolean }) {
  const title = known ? `${names.length} attached: ${names.join(' · ')}` : 'Includes attachments'
  return (
    <span className="iref qt-attach" data-tip={title} aria-label={title}>
      <Paperclip />
      {known && <span className="ct">{names.length}</span>}
    </span>
  )
}

const isBlank = (segs: readonly DocSeg[]): boolean => segs.every((s) => s.k === 'text' && !s.text.trim())

function emptyLabel(doc: ComposerDoc, names: string[]): string {
  return names.length === doc.images.length ? plural(names.length, 'image') : `${names.length} attached`
}

function ComposedText({ doc }: { doc: ComposerDoc }) {
  const blocks = new Map(doc.blocks.map((b) => [b.id, b]))
  const names = attachedNames(doc)
  if (names.length > 0 && isBlank(doc.segs)) return <span className="qt-text">{emptyLabel(doc, names)}</span>
  return (
    <>
      <span className="qt-text">
        {doc.segs.map((seg, i) => (
          <Fragment key={i}>{composedToken(seg, blocks)}</Fragment>
        ))}
      </span>
      {names.length > 0 && <AttachBox names={names} known />}
    </>
  )
}

export function QueuedPromptText({ item, prompt }: { item: QueueItemView; prompt: QueuedPrompt | undefined }) {
  if (prompt?.doc) return <ComposedText doc={prompt.doc} />
  return (
    <>
      <span className="qt-text">
        {item.title && <b className="qt-title">{item.title}</b>}
        {item.text}
      </span>
      {(item.hasImages || item.hasFiles) && <AttachBox names={[]} known={false} />}
    </>
  )
}
