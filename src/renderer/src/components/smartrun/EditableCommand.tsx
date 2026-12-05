// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import { Edit } from '../icons'
import { isComposing } from '../lib/keyboard'

export function CommandInput({
  className,
  value,
  editTitle,
  onCommit,
  onDone
}: {
  className: string
  value: string
  editTitle: string
  onCommit: (value: string) => void
  onDone: () => void
}): React.JSX.Element {
  const [draft, setDraft] = useState(value)
  return (
    <input
      className={`${className} editing`}
      autoFocus
      value={draft}
      aria-label={editTitle}
      onChange={(e) => setDraft(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onBlur={onDone}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (isComposing(e)) return
        if (e.key === 'Enter') {
          const next = draft.trim()
          if (next !== value) onCommit(next)
          onDone()
        } else if (e.key === 'Escape') {
          e.preventDefault()
          onDone()
        }
      }}
    />
  )
}

export function EditableCommand({
  className,
  value,
  placeholder,
  editTitle,
  onCommit
}: {
  className: string
  value: string
  placeholder: string
  editTitle: string
  onCommit: (value: string) => void
}): React.JSX.Element {
  const [editing, setEditing] = useState(false)

  if (editing)
    return <CommandInput className={className} value={value} editTitle={editTitle} onCommit={onCommit} onDone={() => setEditing(false)} />
  return (
    <span className={className}>
      {value ? (
        <span className="cmd-text" data-tip={value}>
          {value}
        </span>
      ) : (
        <span className="cmd-ghost">{placeholder}</span>
      )}
      <button className="edit" data-tip={editTitle} aria-label={editTitle} onClick={() => setEditing(true)}>
        <Edit sw={1.6} />
      </button>
    </span>
  )
}
