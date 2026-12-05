// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { trace } from '../components/lib/trace'
import { focusFindField, useFindTarget } from '../shortcuts/findTargets'

const log = trace('fileviewer')

export interface Match {
  line: number
  col: number
  len: number
}

export interface LineRange {
  start: number
  len: number
  cur: boolean
}

export function computeMatches(text: string, query: string): Match[] {
  if (!query) return []
  const q = query.toLowerCase()
  const out: Match[] = []
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const hay = lines[i]!.toLowerCase()
    let from = 0
    let idx: number
    while ((idx = hay.indexOf(q, from)) !== -1) {
      out.push({ line: i + 1, col: idx, len: query.length })
      from = idx + q.length
    }
  }
  return out
}

export function matchesByLine(matches: Match[], activeIdx: number): Map<number, LineRange[]> {
  const m = new Map<number, LineRange[]>()
  matches.forEach((mt, i) => {
    const arr = m.get(mt.line) ?? []
    arr.push({ start: mt.col, len: mt.len, cur: i === activeIdx })
    m.set(mt.line, arr)
  })
  return m
}

export interface FileFind {
  open: boolean
  query: string
  count: { cur: number; total: number }
  byLine: Map<number, LineRange[]>
  activeLine: number | undefined
  openWith(seed: string): void
  setQuery(q: string): void
  next(): void
  prev(): void
  close(): void
}

export function useFileFind(text: string | undefined, root?: RefObject<HTMLElement | null>): FileFind {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)

  const matches = useMemo(
    () => (text != null && open && query ? computeMatches(text, query) : []),
    [text, open, query]
  )
  useEffect(() => setActiveIdx(0), [query, text])
  useEffect(() => setOpen(false), [text])

  const total = matches.length
  const active = total ? Math.min(activeIdx, total - 1) : 0
  const byLine = useMemo(() => matchesByLine(matches, active), [matches, active])

  const loggedCount = useRef<string>('')
  useEffect(() => {
    if (!open || !query) return
    const sig = `${query}:${total}`
    if (loggedCount.current !== sig) {
      loggedCount.current = sig
      log('glance-find-count', { total })
    }
  }, [open, query, total])

  const find: FileFind = {
    open,
    query,
    count: { cur: total ? active + 1 : 0, total },
    byLine,
    activeLine: total ? matches[active]!.line : undefined,
    openWith: (seed) => {
      log('glance-find-open', { seeded: seed.length > 0 })
      setOpen(true)
      setQuery(seed)
    },
    setQuery,
    next: () => total && (log('glance-find-step', { dir: 'next' }), setActiveIdx((i) => (i + 1) % total)),
    prev: () => total && (log('glance-find-step', { dir: 'prev' }), setActiveIdx((i) => (i - 1 + total) % total)),
    close: () => {
      log('glance-find-close')
      setOpen(false)
      setQuery('')
    }
  }
  useFindTarget({
    holds: () => text != null && !!root?.current?.contains(document.activeElement),
    isOpen: () => open,
    open: () => {
      if (open) focusFindField(root?.current?.querySelector<HTMLInputElement>('.qo-find-input'))
      else find.openWith(query)
    },
    next: find.next,
    prev: find.prev
  })
  return find
}
