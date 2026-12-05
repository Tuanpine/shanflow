// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { TerminalHandle } from './xtermHandle'
import type { TermFindResult } from './termSearch'
import { FileFindBar } from '../../FileFindBar'
import { focusFindField, useFindTarget } from '../../../shortcuts/findTargets'

const NONE: TermFindResult = { index: -1, count: 0 }

export function TermFind({
  stage,
  terminal
}: {
  stage: React.RefObject<HTMLElement | null>
  terminal: () => TerminalHandle | undefined
}): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState(NONE)
  const bar = useRef<HTMLDivElement>(null)
  const term = useRef(terminal)
  term.current = terminal

  useEffect(() => {
    if (!open) return
    const search = term.current()?.search
    const off = search?.onResults(setFound)
    return () => {
      off?.()
      search?.clear()
    }
  }, [open])

  const find = (q: string, dir: 1 | -1, typed = false): void => {
    if (q) return term.current()?.search.find(q, dir, typed)
    term.current()?.search.clear()
    setFound(NONE)
  }

  useFindTarget({
    holds: () => stage.current?.contains(document.activeElement) === true,
    isOpen: () => open,
    open: () => (open ? focusFindField(bar.current?.querySelector('input')) : setOpen(true)),
    next: () => find(query, 1),
    prev: () => find(query, -1)
  })

  if (!open) return null
  const close = (): void => {
    setOpen(false)
    setQuery('')
    setFound(NONE)
    term.current()?.focus()
  }
  return (
    <div className="term-find" ref={bar}>
      <FileFindBar
        label="Find in terminal"
        query={query}
        count={{ cur: found.index + 1, total: found.count }}
        onQuery={(q) => {
          setQuery(q)
          find(q, 1, true)
        }}
        onNext={() => find(query, 1)}
        onPrev={() => find(query, -1)}
        onClose={close}
      />
    </div>
  )
}
