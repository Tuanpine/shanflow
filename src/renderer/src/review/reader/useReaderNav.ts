// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import type { FileChange } from '@shared/protocol'
import { isCmdOrCtrl, isEditableTarget } from '../../components/lib/keyboard'
import { trace } from '../../components/lib/trace'
import type { ViewNav } from './views'

const log = trace('review')

export interface FileNav {
  prev: FileChange | null
  next: FileChange | null
  select: (f: FileChange) => void
}

export function useReaderNav(o: {
  path: string | undefined
  count: number
  fileNav?: FileNav | undefined
  navRef: MutableRefObject<ViewNav | null>
  startAt?: { path: string; change: number } | null | undefined
  holdAt?: number | null | undefined
  onOpen?: (() => void) | undefined
}): {
  cur: number
  setCur: (b: number) => void
  step: (d: 1 | -1) => void
  onKeyDown: (e: React.KeyboardEvent) => void
  canPrev: boolean
  canNext: boolean
} {
  const { path, count, fileNav, navRef, startAt, holdAt } = o
  const [cur, setCurState] = useState(0)
  const edge = useRef<'first' | 'last'>('first')
  const at = count ? Math.min(cur, count - 1) : 0

  useLayoutEffect(() => {
    const asked = startAt && startAt.path === path ? startAt.change : null
    const held = asked == null ? (holdAt ?? null) : null
    const to = Math.min(asked ?? held ?? (edge.current === 'last' ? count - 1 : 0), Math.max(0, count - 1))
    edge.current = 'first'
    setCurState(to)
    if (held == null) requestAnimationFrame(() => navRef.current?.toChange(to))
  }, [path, startAt])

  useLayoutEffect(() => {
    if (holdAt != null && !(startAt && startAt.path === path)) setCurState(Math.min(holdAt, Math.max(0, count - 1)))
  }, [holdAt])

  const setCur = (b: number): void => setCurState(b)
  const step = (d: 1 | -1): void => {
    const next = at + d
    if (count && next >= 0 && next < count) {
      log('change.step', { dir: d > 0 ? 'next' : 'prev', index: next, total: count })
      setCurState(next)
      navRef.current?.toChange(next)
      return
    }
    const to = d > 0 ? fileNav?.next : fileNav?.prev
    if (!to || !fileNav) return
    log('change.step', { dir: d > 0 ? 'next' : 'prev', rollover: to.path })
    edge.current = d > 0 ? 'first' : 'last'
    fileNav.select(to)
  }
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.defaultPrevented || isEditableTarget(e.target)) return
    if (isCmdOrCtrl(e) && !e.altKey && !e.shiftKey && e.key === 'Enter' && o.onOpen) {
      e.preventDefault()
      o.onOpen()
    } else if (e.altKey && !e.metaKey && !e.ctrlKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      step(e.key === 'ArrowDown' ? 1 : -1)
      keepFocusIn(e.currentTarget as HTMLElement)
    }
  }

  return {
    cur: at,
    setCur,
    step,
    onKeyDown,
    canPrev: (count > 0 && at > 0) || !!fileNav?.prev,
    canNext: (count > 0 && at < count - 1) || !!fileNav?.next
  }
}

function keepFocusIn(root: HTMLElement): void {
  requestAnimationFrame(() => {
    if (!root.contains(document.activeElement)) root.focus({ preventScroll: true })
  })
}
