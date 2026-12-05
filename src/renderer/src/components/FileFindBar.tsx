// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import { Search } from './icons'
import { ENTER, ESC, ownKeyTip } from './lib/keyHint'
import { isComposing } from './lib/keyboard'

export function FileFindBar({
  query,
  count,
  onQuery,
  onNext,
  onPrev,
  onClose,
  label: placeholder = 'Find in file'
}: {
  query: string
  count: { cur: number; total: number }
  onQuery: (q: string) => void
  onNext: () => void
  onPrev: () => void
  onClose: () => void
  label?: string
}): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null)
  const opener = useRef<Element | null>(null)
  useEffect(() => {
    const el = inputRef.current!
    opener.current = document.activeElement
    el.focus()
    const n = el.value.length
    el.setSelectionRange(n, n)
  }, [])

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.defaultPrevented || isComposing(e)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      if (e.shiftKey) onPrev()
      else onNext()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      const back = opener.current
      onClose()
      if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true })
    }
  }

  const label = count.total ? `${count.cur}/${count.total}` : query ? '0' : ''
  return (
    <div className="qo-find" role="search">
      <span className="qo-find-icon" aria-hidden="true">
        <Search />
      </span>
      <input
        ref={inputRef}
        className="qo-find-input"
        type="text"
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <span className="qo-find-count" aria-live="polite">
        {label}
      </span>
      <button className="qo-find-btn" aria-label="Previous match" data-tip="Previous" {...ownKeyTip({ key: 'Enter', shift: true })} onClick={onPrev}>
        <svg fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      <button className="qo-find-btn" aria-label="Next match" data-tip="Next" {...ownKeyTip(ENTER)} onClick={onNext}>
        <svg fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
      <button className="qo-find-btn" aria-label="Close find" data-tip="Close" {...ownKeyTip(ESC)} onClick={onClose}>
        <svg fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  )
}
