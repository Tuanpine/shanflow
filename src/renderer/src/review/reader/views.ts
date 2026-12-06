// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react'
import type { LineRange } from '../../fileviewer/fileFind'
import type { Line } from '../../components/diff/diffTokens'
import type { FileModel } from './model'
import { findingRow, hitClasses, slotRows, tickRows, type FindingTick, type ReaderFinding } from './findings'
import type { Row } from './rows'

export interface ViewNav {
  toChange: (b: number) => void
  toRow: (key: number) => void
}

export interface ViewProps {
  model: FileModel
  tok: (text: string) => Line
  wrap: boolean
  cur: number
  onCur: (b: number) => void
  keep?: { isOut: (b: number) => boolean; toggle: (b: number) => void } | undefined
  isOut: (b: number) => boolean
  openAt?: ((n: number) => void) | undefined
  onFold: (key: string, count: number) => void
  marks: Map<number, LineRange[]> | undefined
  navRef: MutableRefObject<ViewNav | null>
  findings?: ViewFindings | undefined
}

export interface ViewFindings {
  items: ReaderFinding[]
  curId?: string | undefined
  onPick: (id: string) => void
  scrollKey: string | null
  hidden: boolean
  slot?: ((f: ReaderFinding, cur: boolean) => ReactNode) | undefined
}

export function scrollPaneTo(pane: HTMLElement, y: number): void {
  pane.scrollTop = Math.max(0, y - pane.clientHeight * 0.3)
}

export function stripClick(
  e: React.MouseEvent<HTMLElement>,
  pane: HTMLElement | null,
  on: { go: (b: number) => void; lead: () => void; find?: ((id: string) => void) | undefined }
): void {
  const tick = (e.target as HTMLElement).closest('[data-find]') as HTMLElement | null
  if (tick && on.find) return on.find(tick.dataset['find']!)
  const mark = (e.target as HTMLElement).closest('[data-go]') as HTMLElement | null
  if (mark) return on.go(Number(mark.dataset['go']))
  if (!pane) return
  const box = e.currentTarget.getBoundingClientRect()
  const y = ((e.clientY - box.top) / box.height) * pane.scrollHeight
  on.lead()
  pane.scrollTop = Math.max(0, y - pane.clientHeight / 2)
}

export function useFrame(fn: () => void): () => void {
  const fnRef = useRef(fn)
  fnRef.current = fn
  const queued = useRef(0)
  useEffect(
    () => () => {
      cancelAnimationFrame(queued.current)
      queued.current = 0
    },
    []
  )
  return useCallback(() => {
    if (queued.current) return
    queued.current = requestAnimationFrame(() => {
      queued.current = 0
      fnRef.current()
    })
  }, [])
}

export function useFindingMarks(
  rows: Row[],
  f: ViewFindings | undefined,
  toRow: (row: number) => void
): { hits: Map<number, string> | undefined; ticks: FindingTick[] | undefined; below: Map<number, ReactNode> | undefined } {
  const items = f?.items
  const curId = f?.curId
  const slot = f && !f.hidden ? f.slot : undefined
  const hits = useMemo(() => items && hitClasses(rows, items, curId), [rows, items, curId])
  const ticks = useMemo(() => items && tickRows(rows, items, curId), [rows, items, curId])
  const below = useMemo(() => {
    if (!items || !slot) return undefined
    const out = new Map<number, ReactNode>()
    for (const [row, fs] of slotRows(rows, items)) {
      const nodes = fs.map((x) => slot(x, x.id === curId)).filter((n) => n != null)
      if (nodes.length) out.set(row, nodes)
    }
    return out
  }, [rows, items, curId, slot])
  const went = useRef<string | null>(null)
  const key = f?.scrollKey ?? null
  useLayoutEffect(() => {
    const cur = items?.find((x) => x.id === curId)
    if (!key || went.current === key || !cur) return
    went.current = key
    const row = findingRow(rows, cur)
    requestAnimationFrame(() => toRow(row))
  })
  return { hits, ticks, below }
}
