// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import type { Bindings } from './router'
import { trace } from '../components/lib/trace'

const log = trace('app')

export interface FindTarget {
  holds(): boolean
  isOpen(): boolean
  open(): void
  next(): void
  prev(): void
}

interface Entry {
  target: FindTarget
  fallback: boolean
  used: number
}

const entries: Entry[] = []
let clock = 0

export function registerFind(target: FindTarget, fallback = false): () => void {
  const entry: Entry = { target, fallback, used: ++clock }
  entries.push(entry)
  return () => {
    const i = entries.indexOf(entry)
    if (i >= 0) entries.splice(i, 1)
  }
}

const nothingFocused = (): boolean => !document.activeElement || document.activeElement === document.body

function focused(): Entry | undefined {
  for (let i = entries.length - 1; i >= 0; i--) if (entries[i]!.target.holds()) return entries[i]
  return nothingFocused() ? fallback() : undefined
}

function fallback(): Entry | undefined {
  return entries.findLast((e) => e.fallback)
}

function openEntry(e: Entry | undefined): boolean {
  if (!e) return false
  e.used = ++clock
  log('find', { open: e.target.isOpen() })
  e.target.open()
  return true
}

export function openFocusedFind(): boolean {
  return openEntry(focused())
}

export function openFallbackFind(): boolean {
  return openEntry(fallback())
}

export function openFind(): boolean {
  return openFocusedFind() || openFallbackFind()
}

export function stepFind(dir: 1 | -1): void {
  const here = focused()
  const e = here?.target.isOpen()
    ? here
    : entries.filter((x) => x.target.isOpen()).reduce<Entry | undefined>((a, x) => (a && a.used > x.used ? a : x), undefined)
  if (!e) return
  e.used = ++clock
  log('find-step', { dir: dir > 0 ? 'next' : 'prev' })
  if (dir > 0) e.target.next()
  else e.target.prev()
}

export function focusFindField(field: HTMLInputElement | null | undefined): void {
  field?.focus()
  field?.select()
}

export function useFindTarget(target: FindTarget, isFallback = false): void {
  const latest = useRef(target)
  latest.current = target
  useEffect(
    () =>
      registerFind(
        {
          holds: () => latest.current.holds(),
          isOpen: () => latest.current.isOpen(),
          open: () => latest.current.open(),
          next: () => latest.current.next(),
          prev: () => latest.current.prev()
        },
        isFallback
      ),
    [isFallback]
  )
}

export const findSteps: Bindings<unknown> = {
  findNext: { run: () => stepFind(1) },
  findPrev: { run: () => stepFind(-1) }
}

export const findCommands: Bindings<unknown> = {
  find: { run: () => void openFind() },
  ...findSteps
}
