// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserTurn } from '../../ports'
import { abortReason, raceSignal } from '../abort'
import { browserError } from '../errors'

interface Turn {
  id: string
  abort: AbortController
  tail: Promise<unknown>
}

export class BrowserTurns {
  private readonly bySession = new Map<string, Turn>()
  private count = 0

  public open(sessionId: string): void {
    if (this.bySession.has(sessionId)) return
    this.bySession.set(sessionId, { id: `${sessionId}:${++this.count}`, abort: new AbortController(), tail: Promise.resolve() })
  }

  public close(sessionId: string): boolean {
    const turn = this.bySession.get(sessionId)
    if (!turn) return false
    this.bySession.delete(sessionId)
    turn.abort.abort(browserError.stopped())
    return true
  }

  public stop(sessionId: string): void {
    this.bySession.get(sessionId)?.abort.abort(browserError.stopped())
  }

  public of(sessionId: string): BrowserTurn | undefined {
    const turn = this.bySession.get(sessionId)
    return turn && { id: turn.id, signal: turn.abort.signal }
  }

  public run<T>(sessionId: string, signal: AbortSignal, op: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const turn = this.bySession.get(sessionId)
    if (!turn) return Promise.reject(browserError.noTurn())
    const both = AbortSignal.any([signal, turn.abort.signal])
    const work = turn.tail.then(() => (both.aborted ? Promise.reject(abortReason(both)) : op(both)))
    turn.tail = work.catch(() => {})
    return raceSignal(work, both)
  }
}
