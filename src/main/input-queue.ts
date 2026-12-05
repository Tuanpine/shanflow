// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface InputQueue<T> {
  iterable: AsyncIterable<T>
  enqueue(msg: T): void
  close(): void
  drain(): T[]
  isOpenAndEmpty(): boolean
  release(): void
  isHeld(): boolean
  discardBuffered(): T[]
  retractLast(keep: (msg: T) => boolean): T | undefined
}

export function createInputQueue<T>(
  seed?: T,
  opts?: { held?: boolean; onConsume?: (entry: T) => void }
): InputQueue<T> {
  const buffer: T[] = seed === undefined ? [] : [seed]
  let pending: ((r: IteratorResult<T>) => void) | null = null
  let closed = false
  let held = opts?.held ?? false
  const DONE: IteratorResult<T> = { value: undefined as never, done: true }

  const takeFront = (): T => {
    const v = buffer.shift() as T
    opts?.onConsume?.(v)
    return v
  }

  const iterable: AsyncIterable<T> = {
    [Symbol.asyncIterator](): AsyncIterator<T> {
      return {
        next(): Promise<IteratorResult<T>> {
          if (!held && buffer.length) return Promise.resolve({ value: takeFront(), done: false })
          if (closed) return Promise.resolve(DONE)
          return new Promise((resolve) => {
            pending = resolve
          })
        },
        return(): Promise<IteratorResult<T>> {
          closed = true
          return Promise.resolve(DONE)
        }
      }
    }
  }

  return {
    iterable,
    enqueue(msg: T): void {
      if (closed) return
      if (pending && !held) {
        const resolve = pending
        pending = null
        opts?.onConsume?.(msg)
        resolve({ value: msg, done: false })
      } else {
        buffer.push(msg)
      }
    },
    release(): void {
      if (!held) return
      held = false
      if (pending && buffer.length) {
        const resolve = pending
        pending = null
        resolve({ value: takeFront(), done: false })
      }
    },
    isHeld(): boolean {
      return held
    },
    discardBuffered(): T[] {
      return buffer.splice(0, buffer.length)
    },
    close(): void {
      closed = true
      if (pending) {
        const resolve = pending
        pending = null
        resolve(DONE)
      }
    },
    drain(): T[] {
      const rest = buffer.splice(0, buffer.length)
      closed = true
      if (pending) {
        const resolve = pending
        pending = null
        resolve(DONE)
      }
      return rest
    },
    isOpenAndEmpty(): boolean {
      return !closed && buffer.length === 0
    },
    retractLast(keep: (msg: T) => boolean): T | undefined {
      if (!buffer.length) return undefined
      const tail = buffer[buffer.length - 1]
      if (tail === undefined) return undefined
      if (!keep(tail)) return undefined
      buffer.pop()
      return tail
    }
  }
}
