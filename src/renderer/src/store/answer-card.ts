// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ThreadItem } from './thread-types'
import type { StoreSet } from './slices/kit'
import { mapThreads } from './thread-ops'
import { trace } from '../components/lib/trace'

const log = trace('store')

export async function answerCard<T extends ThreadItem>(
  set: StoreSet,
  match: (it: ThreadItem) => it is T,
  resolved: (it: T) => T,
  send: () => Promise<unknown>
): Promise<boolean> {
  const before = new Map<ThreadItem, ThreadItem>()
  set((s) => ({
    threads: mapThreads(s.threads, (it) => {
      if (!match(it)) return it
      const next = resolved(it)
      before.set(next, it)
      return next
    })
  }))
  try {
    await send()
    return true
  } catch (err) {
    log.warn('answer.failed — the card reopens', { err: String(err) })
    set((s) => ({ threads: mapThreads(s.threads, (it) => before.get(it) ?? it) }))
    return false
  }
}
