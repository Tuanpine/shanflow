// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import { Edit } from '../icons'
import { isComposing } from './keyboard'

export function RenameableName({
  name,
  editTitle,
  onCommit,
  after
}: {
  name: string
  editTitle: string
  onCommit: (name: string) => void
  after?: React.ReactNode
}): React.JSX.Element {
  const [draft, setDraft] = useState<string | null>(null)

  if (draft != null) {
    return (
      <input
        className="rename-input"
        autoFocus
        value={draft}
        aria-label={editTitle}
        onChange={(e) => setDraft(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (isComposing(e) || (e.key !== 'Enter' && e.key !== 'Escape')) return
          e.preventDefault()
          const next = draft.trim()
          if (e.key === 'Enter' && next && next !== name) onCommit(next)
          setDraft(null)
        }}
      />
    )
  }
  return (
    <span className="nm">
      <span
        className="pname"
        data-tip={name}
        onDoubleClick={(e) => {
          e.stopPropagation()
          setDraft(name)
        }}
      >
        {name}
      </span>
      {after}
      <button
        className="rename-edit"
        data-tip={editTitle}
        aria-label={editTitle}
        onClick={(e) => {
          e.stopPropagation()
          setDraft(name)
        }}
      >
        <Edit sw={1.6} />
      </button>
    </span>
  )
}
