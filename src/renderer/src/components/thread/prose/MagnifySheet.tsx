// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../../../store'
import type { Magnified } from '../../../store/slices/shell'
import { useSessionEngine } from '../thread-engine'
import { ANSWER_LABEL } from '../../engines/engine-copy'
import { isComposing } from '../../lib/keyboard'
import { MAGNIFY_SIZES } from '../../../store/types'
import { Close } from '../../icons'
import { MarkdownText } from '../MarkdownText'
import { magnifiableMessages, magnifyStep } from '../hooks/useMagnify'
import { useViewActions, ViewActionBar } from '../../lib/ViewActions'
import { copyText } from '../../lib/clipboard'
import { trace } from '../../lib/trace'
import { keyTip, keyText, platform } from '../../lib/chords'
import { chordsFor, shortcut } from '@shared/shortcuts/registry'

const log = trace('thread')

const SCROLL_STEP = 48

function sizeKeys(): string[] {
  return chordsFor(shortcut('magnifySize')!, platform()).map(keyText)
}

const ARROW: Readonly<Record<string, 1 | -1>> = { ArrowUp: -1, ArrowDown: 1 }
const SIZE: Readonly<Record<string, 1 | -1>> = { '+': 1, '=': 1, '-': -1 }

interface SheetKeys {
  step: (d: 1 | -1) => void
  scroll: (d: 1 | -1) => void
  size: (d: 1 | -1) => void
}

function sheetKey(e: React.KeyboardEvent, k: SheetKeys): boolean {
  const arrow = ARROW[e.key]
  const size = SIZE[e.key]
  if (e.altKey) {
    if (!arrow || e.shiftKey) return false
    k.step(arrow)
    return true
  }
  if (arrow) k.scroll(arrow)
  else if (size) k.size(size)
  return !!(arrow || size)
}

function trapTab(e: React.KeyboardEvent, sheet: HTMLElement): void {
  const focusables = sheet.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  const at = document.activeElement
  const to = e.shiftKey ? (at === first || at === sheet ? last : undefined) : at === last ? first : undefined
  if (!to) return
  e.preventDefault()
  to.focus()
}

function whoLabel(who: 'user' | 'assistant' | 'aside'): string {
  return who === 'user' ? 'you' : who === 'aside' ? 'side chat' : 'agent'
}

export function MagnifySheet() {
  const magnify = useStore((s) => s.magnify)
  if (!magnify) return null
  return <Sheet {...magnify} />
}

function Sheet({ sessionId, who, text, id }: Magnified) {
  const sizeIdx = useStore((s) => s.magnifySizeIdx)
  const stepMagnify = useStore((s) => s.stepMagnify)
  const openMagnify = useStore((s) => s.openMagnify)
  const closeMagnify = useStore((s) => s.closeMagnify)
  const quoteToComposer = useStore((s) => s.quoteToComposer)
  const seedAsideAttach = useStore((s) => s.seedAsideAttach)
  const sessionTitle = useStore((s) => s.sessions.find((x) => x.id === sessionId)?.title ?? '')
  const engine = useSessionEngine(sessionId)
  const sheetRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [full, setFull] = useState(false)

  const va = useViewActions({
    surface: 'magnify',
    selectionRoot: scrollRef,
    base: () => text,
    envelope: () => (sessionTitle ? `session “${sessionTitle}” · ${whoLabel(who)}` : whoLabel(who))
  })

  useEffect(() => {
    log('magnify-mount', { who })
    const invoker = document.activeElement as HTMLElement | null
    sheetRef.current?.focus()
    return () => {
      log('magnify-unmount')
      invoker?.focus?.()
    }
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0)
  }, [id, text])

  function nav(d: number) {
    if (who === 'aside') return
    const next = magnifyStep(magnifiableMessages(useStore.getState().threads[sessionId] ?? []), id, d)
    if (next) {
      log('magnify-nav', { dir: d, to: next.id })
      openMagnify({ sessionId, ...next })
    }
  }

  const keys: SheetKeys = {
    step: nav,
    scroll: (d) => scrollRef.current?.scrollBy({ top: d * SCROLL_STEP }),
    size: stepMagnify
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.defaultPrevented || isComposing(e) || e.metaKey || e.ctrlKey) return
    if (sheetKey(e, keys)) e.preventDefault()
    else if (e.key === 'Tab') trapTab(e, sheetRef.current!)
  }

  return (
    <div
      className={`mag-overlay${full ? ' full' : ''}`}
      onClick={(e) => e.target === e.currentTarget && closeMagnify()}
    >
      <div
        className={`mag-sheet${full ? ' full' : ''}`}
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label="Magnified message"
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <div className="mag-h">
          <span className="mag-who">
            {who === 'user' ? 'Your prompt' : who === 'aside' ? 'Side chat answer' : ANSWER_LABEL[engine]}
          </span>
          <ViewActionBar
            va={va}
            verbs={[
              { verb: 'copy', title: 'Copy', run: copyText },
              { verb: 'quote', title: 'Quote', run: (p) => quoteToComposer(p) },
              {
                verb: 'aside',
                title: 'Ask in side chat',
                run: seedAsideAttach
              }
            ]}
            srcTitle="Include source"
          />
          <div className="vm vm-seg" role="group" aria-label="Placement">
            <button
              className={`vm-rung${full ? '' : ' active'}`}
              aria-pressed={!full}
              onClick={() => setFull(false)}
              data-tip="Centered sheet"
            >
              Float
            </button>
            <button
              className={`vm-rung${full ? ' active' : ''}`}
              aria-pressed={full}
              onClick={() => setFull(true)}
              data-tip="Full width"
            >
              Full
            </button>
          </div>
          <div className="mag-size" role="group" aria-label="Reading text size">
            <button
              className="mag-step sm"
              disabled={sizeIdx === 0}
              onClick={() => stepMagnify(-1)}
              aria-label="Smaller text"
              data-tip="Smaller text"
              data-key={sizeKeys()[1]}
            >
              A
            </button>
            <button
              className="mag-step lg"
              disabled={sizeIdx === MAGNIFY_SIZES.length - 1}
              onClick={() => stepMagnify(1)}
              aria-label="Larger text"
              data-tip="Larger text"
              data-key={sizeKeys()[0]}
            >
              A
            </button>
          </div>
          <button className="mag-x" onClick={closeMagnify} aria-label="Close" data-tip="Close" {...keyTip('dismiss')}>
            <Close />
          </button>
        </div>
        <div className="mag-scroll" ref={scrollRef}>
          <div className="mag-content" style={{ fontSize: MAGNIFY_SIZES[sizeIdx] }}>
            <MarkdownText text={text} />
          </div>
        </div>
      </div>
    </div>
  )
}
