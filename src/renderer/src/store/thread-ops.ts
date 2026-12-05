// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { State, ThreadItem } from './types'

type SetFn = (fn: (s: State) => Partial<State>) => void

export function mapThreads(
  threads: Record<string, ThreadItem[]>,
  fn: (it: ThreadItem) => ThreadItem
): Record<string, ThreadItem[]> {
  let anyChanged = false
  const out: Record<string, ThreadItem[]> = {}
  for (const [k, items] of Object.entries(threads)) {
    let mapped = items
    for (let i = 0; i < items.length; i++) {
      const cur = items[i]
      if (!cur) continue
      const next = fn(cur)
      if (next !== cur) {
        if (mapped === items) mapped = items.slice()
        mapped[i] = next
      }
    }
    out[k] = mapped
    if (mapped !== items) anyChanged = true
  }
  return anyChanged ? out : threads
}

export function appendItem(set: SetFn, sid: string, item: ThreadItem): void {
  set((s) => ({
    threads: { ...s.threads, [sid]: [...(s.threads[sid] ?? []), item] }
  }))
}

type ActionItem = Extract<ThreadItem, { role: 'action' }>
type AlsoPatch = (s: State, prev: ActionItem | undefined) => Partial<State>

export function upsertAction(set: SetFn, sid: string, item: ActionItem, also?: AlsoPatch): void {
  set((s) => {
    const items = s.threads[sid] ?? []
    const at = items.findLastIndex((it) => it.role === 'action' && it.id === item.id)
    const prev = items[at]
    const next = prev?.role === 'action' ? items.with(at, { ...prev, card: item.card }) : [...items, item]
    return { threads: { ...s.threads, [sid]: next }, ...also?.(s, prev?.role === 'action' ? prev : undefined) }
  })
}

export function updateAction(
  set: SetFn,
  sid: string,
  actionId: string,
  up: { fn: (it: ActionItem) => ThreadItem; also?: AlsoPatch }
): void {
  set((s) => {
    const items = s.threads[sid] ?? []
    const at = items.findLastIndex((it) => it.role === 'action' && it.id === actionId)
    const prev = items[at]
    if (prev?.role !== 'action') return s
    const next = up.fn(prev)
    return next === prev ? s : { threads: { ...s.threads, [sid]: items.with(at, next) }, ...up.also?.(s, prev) }
  })
}

export function updateNote(
  set: SetFn,
  sid: string,
  noteId: string,
  fn: (it: Extract<ThreadItem, { role: 'note' }>) => ThreadItem
): void {
  set((s) => {
    const items = s.threads[sid] ?? []
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (!it || it.role !== 'note' || it.id !== noteId) continue
      const next = fn(it)
      if (next === it) return s
      const patched = items.slice()
      patched[i] = next
      return { threads: { ...s.threads, [sid]: patched } }
    }
    return s
  })
}

export function mapThread(
  threads: Record<string, ThreadItem[]>,
  sid: string,
  fn: (it: ThreadItem) => ThreadItem
): Record<string, ThreadItem[]> {
  return { ...threads, [sid]: (threads[sid] ?? []).map(fn) }
}

export function truncateThread(
  threads: Record<string, ThreadItem[]>,
  sid: string,
  endIndex: number
): Record<string, ThreadItem[]> {
  return { ...threads, [sid]: (threads[sid] ?? []).slice(0, endIndex) }
}

export function filterThread(
  threads: Record<string, ThreadItem[]>,
  sid: string,
  predicate: (it: ThreadItem) => boolean
): Record<string, ThreadItem[]> {
  return { ...threads, [sid]: (threads[sid] ?? []).filter(predicate) }
}
