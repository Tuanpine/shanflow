// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserEvent } from '@shared/protocol'
import type { Point } from '../../ports'
import { raceSignal } from '../abort'

export const CURSOR_WAIT_MS = 1500

export interface CursorMove {
  sessionId: string
  pageId: string
  point: Point
  press: boolean
  wait: boolean
}

export class CursorChoreographer {
  private seq = 0
  private readonly waiting = new Map<number, () => void>()

  public constructor(private readonly emit: (e: BrowserEvent) => void) {}

  public async move(m: CursorMove, signal: AbortSignal): Promise<void> {
    const seq = ++this.seq
    const [x, y] = m.point
    const press = m.press ? { press: true as const } : {}
    this.emit({ type: 'browser.cursor', sessionId: m.sessionId, pageId: m.pageId, x, y, seq, ...press })
    if (m.wait) await raceSignal(this.arrival(seq), signal).finally(() => this.waiting.delete(seq))
  }

  public arrived(seq: number): void {
    this.waiting.get(seq)?.()
  }

  private arrival(seq: number): Promise<void> {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(done, CURSOR_WAIT_MS)
      function done(): void {
        clearTimeout(timer)
        resolve()
      }
      this.waiting.set(seq, done)
    })
  }
}
