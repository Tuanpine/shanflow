// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo, useState, type RefObject } from 'react'
import { focusFindField, useFindTarget } from '../shortcuts/findTargets'
import type { DiffLayout, DiffLine } from '@shared/protocol'
import type { SplitRow } from '../components/diff/splitRows'
import type { LineRange } from '../fileviewer/fileFind'
import { trace } from '../components/lib/trace'

const log = trace('review')

export interface DiffSearchLine {
  row: number
  text: string
}

interface DiffMatch {
  row: number
  col: number
  len: number
}

export function buildDiffSearchLines(args: {
  findable: boolean
  layout: DiffLayout
  rows: DiffLine[]
  splitRows: SplitRow[] | undefined
  focusedSide: 'l' | 'r'
}): DiffSearchLine[] {
  const { findable, layout, rows, splitRows, focusedSide } = args
  if (!findable) return []
  const out: DiffSearchLine[] = []
  if (layout === 'split' && splitRows) {
    splitRows.forEach((r, i) => {
      if (r.kind === 'hunk') return
      const cell = focusedSide === 'l' ? r.left : r.right
      if (cell) out.push({ row: i, text: cell.text })
    })
    return out
  }
  rows.forEach((l, i) => {
    if (l.type !== 'hunk') out.push({ row: i, text: l.text })
  })
  return out
}

export function computeDiffMatches(lines: DiffSearchLine[], query: string): DiffMatch[] {
  if (!query) return []
  const q = query.toLowerCase()
  const out: DiffMatch[] = []
  for (const { row, text } of lines) {
    const hay = text.toLowerCase()
    let from = 0
    let idx: number
    while ((idx = hay.indexOf(q, from)) !== -1) {
      out.push({ row, col: idx, len: query.length })
      from = idx + q.length
    }
  }
  return out
}

export interface DiffFind {
  open: boolean
  query: string
  count: { cur: number; total: number }
  byRow: Map<number, LineRange[]>
  activeRow: number | undefined
  openWith(seed: string): void
  setQuery(q: string): void
  next(): void
  prev(): void
  close(): void
}

export function useDiffFind(lines: DiffSearchLine[], resetKey: unknown): DiffFind {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)

  const matches = useMemo(
    () => (open && query ? computeDiffMatches(lines, query) : []),
    [lines, open, query]
  )
  useEffect(() => setActiveIdx(0), [query, lines])
  useEffect(() => {
    setOpen(false)
    setQuery('')
  }, [resetKey])

  const total = matches.length
  const active = total ? Math.min(activeIdx, total - 1) : 0
  const byRow = useMemo(() => {
    const m = new Map<number, LineRange[]>()
    matches.forEach((mt, i) => {
      const arr = m.get(mt.row) ?? []
      arr.push({ start: mt.col, len: mt.len, cur: i === active })
      m.set(mt.row, arr)
    })
    return m
  }, [matches, active])

  return {
    open,
    query,
    count: { cur: total ? active + 1 : 0, total },
    byRow,
    activeRow: total ? matches[active]!.row : undefined,
    openWith: (seed) => {
      log('diff-find-open', { seeded: seed.length > 0 })
      setOpen(true)
      setQuery(seed)
    },
    setQuery,
    next: () => total && (log('diff-find-step', { dir: 'next' }), setActiveIdx((i) => (i + 1) % total)),
    prev: () => total && (log('diff-find-step', { dir: 'prev' }), setActiveIdx((i) => (i - 1 + total) % total)),
    close: () => {
      log('diff-find-close')
      setOpen(false)
      setQuery('')
    }
  }
}

const inRegion = (reader: HTMLElement | null): boolean =>
  !!(reader?.closest('.review-view') ?? reader)?.contains(document.activeElement)

export function useDiffFindKeys(
  findable: boolean,
  find: DiffFind,
  findBarRef: RefObject<HTMLDivElement | null>,
  reader: HTMLElement | null
): void {
  useFindTarget({
    holds: () => inRegion(reader),
    isOpen: () => find.open,
    open: () => {
      if (find.open) return focusFindField(findBarRef.current?.querySelector('input'))
      if (findable) find.openWith(window.getSelection()?.toString().split('\n')[0] ?? '')
    },
    next: find.next,
    prev: find.prev
  })
}
