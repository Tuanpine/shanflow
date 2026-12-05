// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { BrowserPage } from '@shared/protocol'
import { useStore } from './state/bound'
import { addressText } from './address'
import { pagesOf, suggest, typedTarget, type SuggestRow, type VisitedPage } from './suggest'
import { SuggestList } from './SuggestList'

interface Edit {
  typed: string
  complete: boolean
  rows: SuggestRow[]
  sel: number
  open: boolean
}

const CLOSED: Edit = { typed: '', complete: true, rows: [], sel: 0, open: false }

export function AddressEdit(props: { page: BrowserPage; initial: string; onDone: (to: string | null) => void }): React.JSX.Element {
  const { page, initial, onDone } = props
  const ref = useRef<HTMLInputElement>(null)
  const [field, setField] = useState<HTMLInputElement | null>(null)
  const [ed, setEd] = useState<Edit>(CLOSED)
  const { pages, setPages, kept } = useVisited(page)
  const forget = useStore((s) => s.forgetBrowserHistory)
  useLayoutEffect(() => {
    ref.current!.focus()
    ref.current!.select()
    setField(ref.current)
  }, [])

  const refresh = (typed: string, complete: boolean, from: readonly VisitedPage[] = pages): Edit => {
    const el = ref.current!
    if (!typed) return { ...CLOSED, complete }
    const { rows, completion } = suggest(typed, from, complete)
    if (completion) {
      el.value = completion
      el.setSelectionRange(typed.length, completion.length)
    }
    return { typed, complete, rows, sel: 0, open: true }
  }
  const show = (row: SuggestRow): string => (row.kind === 'typed' ? ed.typed : addressText(row.page.url))
  const go = (text: string): void => onDone(text.trim() ? typedTarget(text.trim()) : null)
  const open = (row: SuggestRow): void => (row.kind === 'page' ? onDone(row.page.url) : go(ed.typed))
  const remove = (gone: VisitedPage): void => {
    forget(page.id, gone.url)
    const at = ed.rows.findIndex((r) => r.kind === 'page' && r.page === gone)
    const left = pages.filter((p) => p !== gone)
    setPages(left)
    ref.current!.value = ed.typed
    const next = refresh(ed.typed, ed.complete, left)
    const sel = Math.min(at < ed.sel ? ed.sel - 1 : ed.sel, next.rows.length - 1)
    if (sel > 0) ref.current!.value = show(next.rows[sel]!)
    setEd({ ...next, sel })
  }

  type Key = (e: React.KeyboardEvent<HTMLInputElement>) => void
  const move =
    (by: number): Key =>
    (e) => {
      if (!ed.open) return
      e.preventDefault()
      const sel = Math.max(0, Math.min(ed.rows.length - 1, ed.sel + by))
      e.currentTarget.value = show(ed.rows[sel]!)
      setEd({ ...ed, sel })
    }
  const keys: Record<string, Key> = {
    ArrowDown: move(1),
    ArrowUp: move(-1),
    Enter: (e) => {
      e.preventDefault()
      if (ed.open) open(ed.rows[ed.sel]!)
      else go(e.currentTarget.value)
    },
    Escape: (e) => {
      if (!ed.open) return onDone(null)
      e.stopPropagation()
      e.currentTarget.value = ed.typed
      setEd({ ...ed, open: false })
    },
    Backspace: (e) => {
      const row = ed.rows[ed.sel]
      if (!e.shiftKey || !ed.open || !kept || row?.kind !== 'page') return
      e.preventDefault()
      remove(row.page)
    }
  }
  const onKeyDown: Key = (e) => {
    if (!e.nativeEvent.isComposing) keys[e.key]?.(e)
  }

  return (
    <>
      <input
        ref={ref}
        className="bw-url focus"
        defaultValue={initial}
        spellCheck={false}
        aria-label="Address"
        aria-autocomplete="both"
        aria-expanded={ed.open}
        placeholder="An address, or a file in this project"
        onBlur={() => onDone(null)}
        onKeyDown={onKeyDown}
        onInput={(e) => {
          const input = e.nativeEvent as InputEvent
          const deleting = input.inputType?.startsWith('delete') ?? false
          setEd(refresh(e.currentTarget.value, !deleting && !input.isComposing))
        }}
      />
      {ed.open && field && (
        <SuggestList field={field} typed={ed.typed} rows={ed.rows} sel={ed.sel} onRemove={kept ? remove : null} onOpen={open} />
      )}
    </>
  )
}

function useVisited(page: BrowserPage): { pages: VisitedPage[]; setPages: (p: VisitedPage[]) => void; kept: boolean } {
  const load = useStore((s) => s.loadBrowserHistory)
  const kept = useStore((s) => {
    const projectId = s.sessions.find((x) => x.id === page.sessionId)?.projectId
    return s.projects.find((p) => p.id === projectId)?.browserKeepCookies !== false
  })
  const [pages, setPages] = useState<VisitedPage[]>([])
  useEffect(() => {
    let live = true
    void load(page.id).then((rows) => live && setPages(pagesOf(rows)))
    return () => {
      live = false
    }
  }, [load, page.id])
  return { pages, setPages, kept }
}
