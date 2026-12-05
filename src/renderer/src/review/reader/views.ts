// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useRef, type MutableRefObject } from 'react'
import type { LineRange } from '../../fileviewer/fileFind'
import type { Line } from '../../components/diff/diffTokens'
import type { FileModel } from './model'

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
}

export function scrollPaneTo(pane: HTMLElement, y: number): void {
  pane.scrollTop = Math.max(0, y - pane.clientHeight * 0.3)
}

export function stripClick(
  e: React.MouseEvent<HTMLElement>,
  pane: HTMLElement | null,
  go: (b: number) => void,
  lead: () => void
): void {
  const mark = (e.target as HTMLElement).closest('[data-go]') as HTMLElement | null
  if (mark) return go(Number(mark.dataset['go']))
  if (!pane) return
  const box = e.currentTarget.getBoundingClientRect()
  const y = ((e.clientY - box.top) / box.height) * pane.scrollHeight
  lead()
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
