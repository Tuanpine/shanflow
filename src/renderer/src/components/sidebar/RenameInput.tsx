// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState, useRef, useEffect, type KeyboardEvent } from 'react'
import { isComposing } from '../lib/keyboard'

export function RenameInput({
  value,
  onCommit,
  onCancel
}: {
  value: string
  onCommit: (v: string) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(value)
  const ref = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])
  function key(e: KeyboardEvent<HTMLInputElement>) {
    if (isComposing(e) || (e.key !== 'Enter' && e.key !== 'Escape')) return
    e.preventDefault()
    done.current = true
    ref.current?.closest<HTMLElement>('[role="treeitem"]')?.focus()
    if (e.key === 'Enter') onCommit(draft)
    else onCancel()
  }
  return (
    <input
      ref={ref}
      className="rename-input"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={key}
      onBlur={() => !done.current && onCommit(draft)}
      onClick={(e) => e.stopPropagation()}
    />
  )
}
