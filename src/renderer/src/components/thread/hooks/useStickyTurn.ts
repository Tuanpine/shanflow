// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ThreadItem } from '../../../store'
import { isComposing } from '../../lib/keyboard'
import { promptPreview, OFF_WINDOW_LABEL, OFF } from '../turn/sticky'
import { trace } from '../../lib/trace'
import type { Follow } from './useFollow'

const log = trace('sticky')

export const SHOW_TURN_STICKY = false

let jumpHere: (() => void) | undefined

export function jumpToPrompt(): boolean {
  jumpHere?.()
  return !!jumpHere
}

export function usePromptJump(jump: () => void): void {
  useEffect(() => {
    jumpHere = jump
    return () => {
      if (jumpHere === jump) jumpHere = undefined
    }
  })
}

export function turnAtTop(el: HTMLElement): string | null {
  const fold = el.getBoundingClientRect().top
  let id: string | null = null
  for (const t of el.querySelectorAll<HTMLElement>('[data-turn-id]')) {
    if (t.getBoundingClientRect().top >= fold + 1) break
    id = t.dataset.turnId ?? null
  }
  return id
}

export function useStickyTurn(sessionId: string, items: ThreadItem[], follow: Follow) {
  const [stickyId, setStickyId] = useState<string | null>(null)
  const [stickyShow, setStickyShow] = useState(false)
  const [stickyExpanded, setStickyExpanded] = useState(false)
  const stickyIdRef = useRef<string | null>(null)
  const stickyShowRef = useRef(false)
  const stickyExpandedRef = useRef(false)
  const frameRef = useRef(0)

  useEffect(() => {
    stickyIdRef.current = null
    stickyShowRef.current = false
    setStickyId(null)
    setStickyShow(false)
    setStickyExpanded(false)
  }, [sessionId])

  const collapse = () => {
    if (!stickyExpandedRef.current) return
    stickyExpandedRef.current = false
    setStickyExpanded(false)
  }

  const setSticky = (id: string | null, show: boolean) => {
    if (stickyIdRef.current !== id) {
      log('pin', { id: id === OFF ? 'OFF' : id })
      stickyIdRef.current = id
      setStickyId(id)
      collapse()
    }
    if (stickyShowRef.current !== show) {
      stickyShowRef.current = show
      setStickyShow(show)
      if (!show) collapse()
    }
  }

  const updateSticky = (el: HTMLDivElement, start: number) => {
    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      if (follow.following()) return
      const id = turnAtTop(el)
      if (id) setSticky(id, true)
      else if (start > 0) setSticky(OFF, true)
      else setSticky(null, false)
    })
  }

  useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

  const toggleExpand = () => {
    const next = !stickyExpandedRef.current
    stickyExpandedRef.current = next
    setStickyExpanded(next)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || isComposing(e) || !stickyExpandedRef.current) return
      e.preventDefault()
      collapse()
    }
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null
      if (t && !t.closest('.turn-sticky')) collapse()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onDown)
    }
  }, [])

  const { stickyLabel, stickyFull } = useMemo(() => {
    if (!stickyId || stickyId === OFF) return { stickyLabel: OFF_WINDOW_LABEL, stickyFull: '' }
    const it = items.find((i) => i.id === stickyId)
    if (!it || it.role !== 'user') return { stickyLabel: OFF_WINDOW_LABEL, stickyFull: '' }
    return {
      stickyLabel: promptPreview(it.text, it.images),
      stickyFull: it.text.trim() ? it.text : ''
    }
  }, [stickyId, items])

  return {
    stickyLabel,
    stickyFull,
    stickyShow,
    stickyExpanded,
    toggleExpand,
    collapse,
    updateSticky
  }
}

export type Sticky = ReturnType<typeof useStickyTurn>
