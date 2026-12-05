// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { KeyboardEvent } from 'react'
import { isComposing, isFieldTarget } from '../../lib/keyboard'
import { prefersReducedMotion } from '../../lib/reducedMotion'
import { trace } from '../../lib/trace'
import type { Follow } from './useFollow'

const log = trace('thread')

const ARTICLE = '[role="article"]'

export function messagesIn(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(ARTICLE)].filter((m) => !m.parentElement?.closest(ARTICLE))
}

function readingIndex(root: HTMLElement, list: HTMLElement[]): number {
  const edge = root.getBoundingClientRect().top + 8
  return list.reduce((r, m, i) => (m.getBoundingClientRect().top <= edge ? i : r), -1)
}

export function stepTarget(root: HTMLElement, list: HTMLElement[], dir: 1 | -1, active: Element | null): number {
  const at = list.findIndex((m) => m.contains(active))
  const to = at >= 0 ? at + dir : dir > 0 ? readingIndex(root, list) + 1 : readingIndex(root, list)
  return Math.max(0, Math.min(list.length - 1, to))
}

function stepMessage(root: HTMLElement, dir: 1 | -1, follow: Follow): void {
  const list = messagesIn(root)
  if (!list.length) return
  const to = stepTarget(root, list, dir, document.activeElement)
  log('nav-step', { dir, to, count: list.length })
  list[to]!.focus({ preventScroll: true })
  follow.revealElement(list[to]!)
}

function toEnd(root: HTMLElement, end: boolean, follow: Follow): void {
  const list = messagesIn(root)
  log('nav-key', { key: end ? 'End' : 'Home' })
  ;(end ? list.at(-1) : list[0])?.focus({ preventScroll: true })
  if (end) return follow.engage('end')
  follow.release('home')
  root.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
}

export function useThreadNav(follow: Follow): (e: KeyboardEvent<HTMLElement>) => void {
  return (e) => {
    if (e.defaultPrevented || isComposing(e) || isFieldTarget(e.target) || e.metaKey || e.ctrlKey || e.shiftKey) return
    if (!e.currentTarget.contains(e.target as Node)) return
    const arrow = e.key === 'ArrowUp' || e.key === 'ArrowDown'
    if (e.altKey && arrow) stepMessage(e.currentTarget, e.key === 'ArrowDown' ? 1 : -1, follow)
    else if (!e.altKey && (e.key === 'Home' || e.key === 'End')) toEnd(e.currentTarget, e.key === 'End', follow)
    else return
    e.preventDefault()
  }
}
