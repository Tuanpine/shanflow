// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { BrowserFindResult, BrowserFindStep, BrowserPage } from '@shared/protocol'
import { useStore } from './state/bound'
import { CloseGlyph } from './menu/menuIcons'
import { findBarPlace } from './findPlace'
import type { Size } from './hostLayout'
import { docZoom, layoutRect } from '../../fontScale'
import { isComposing } from '../lib/keyboard'
import { ENTER, ESC, ownKeyTip } from '../lib/keyHint'
import { focusFindField, useFindTarget } from '../../shortcuts/findTargets'
import { browserFocused } from './browserFocus'

export function FindBar({ page, slot }: { page: BrowserPage; slot: Size | null }): React.JSX.Element | null {
  const on = useStore((s) => s.browserFindOn === page.id)
  useEffect(
    () => () => {
      if (useStore.getState().browserFindOn === page.id) useStore.getState().closeBrowserFind()
    },
    [page.id]
  )
  return on ? <FindField page={page} slot={slot} /> : null
}

function rereadScroll(page: BrowserPage): void {
  if (!useStore.getState().browserMarks[page.sessionId]?.some((m) => m.pageId === page.id)) return
  window.api
    .browserPageScroll(page.id)
    .then((scroll) => scroll && useStore.getState().setPageScroll(page.id, scroll))
    .catch(() => {})
}

function FindField({ page, slot }: { page: BrowserPage; slot: Size | null }): React.JSX.Element {
  const close = useStore((s) => s.closeBrowserFind)
  const findIn = useStore((s) => s.findInBrowserPage)
  const [text, setText] = useState('')
  const [found, setFound] = useState<BrowserFindResult | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const latest = useRef(0)
  useLayoutEffect(() => input.current?.focus(), [])
  useEffect(() => {
    if (page.control === 'agent') close()
  }, [page.control, close])
  const find = (q: string, step: BrowserFindStep): void => {
    const mine = ++latest.current
    void findIn(page.id, q, step).then((r) => {
      if (mine !== latest.current) return
      setFound(q ? r : null)
      input.current?.focus()
      rereadScroll(page)
    })
  }
  const step = (to: BrowserFindStep) => () => text && find(text, to)
  useFindTarget({
    holds: browserFocused,
    isOpen: () => true,
    open: () => focusFindField(input.current),
    next: step('next'),
    prev: step('prev')
  })
  const none = found?.matches === 0
  const place = slot && bar.current ? findBarPlace(found?.box, { page, slot, bar: layoutRect(bar.current), appZoom: docZoom() }) : null
  return (
    <div className="bw-find" style={place ? { ...place, ...('left' in place ? { right: 'auto' } : {}) } : undefined} ref={bar} role="search" aria-label="Find in page">
      <input
        ref={input}
        value={text}
        placeholder="Find in page"
        spellCheck={false}
        autoComplete="off"
        aria-label="Find in page"
        onChange={(e) => {
          setText(e.target.value)
          find(e.target.value, 'new')
        }}
        onKeyDown={(e) => {
          if (e.defaultPrevented || isComposing(e)) return
          if (e.key === 'Enter') {
            e.preventDefault()
            step(e.shiftKey ? 'prev' : 'next')()
          } else if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            close()
          }
        }}
      />
      <span className={`n${none ? ' none' : ''}`} aria-live="polite">
        {found && (none ? 'None' : `${found.active} of ${found.matches}`)}
      </span>
      <button className="ico-btn" data-tip="Previous" {...ownKeyTip({ ...ENTER, shift: true })} aria-label="Previous match" onClick={step('prev')}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m18 15-6-6-6 6" />
        </svg>
      </button>
      <button className="ico-btn" data-tip="Next" {...ownKeyTip(ENTER)} aria-label="Next match" onClick={step('next')}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <button className="ico-btn" data-tip="Close" {...ownKeyTip(ESC)} aria-label="Close find" onClick={close}>
        <CloseGlyph />
      </button>
    </div>
  )
}
