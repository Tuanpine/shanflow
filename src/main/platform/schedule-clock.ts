// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FireMode } from '../schedule/schedule-service'
import { logger } from './logger'

export const TICK_MS = 30_000
export const WAKE_GAP_MS = 5 * 60_000
export const SETTLE_MS = 60_000

const log = logger('schedule-clock')

export class ScheduleClock {
  private interval: ReturnType<typeof setInterval> | undefined
  private settling: ReturnType<typeof setTimeout> | undefined
  private lastTick = 0

  public constructor(
    private readonly fireDue: (mode: FireMode) => Promise<void>,
    private readonly now: () => number = Date.now
  ) {}

  public start(): void {
    if (this.interval) return
    this.lastTick = this.now()
    this.interval = setInterval(() => this.tick(), TICK_MS)
    this.interval.unref()
    this.settle()
  }

  private tick(): void {
    const now = this.now()
    const woke = now - this.lastTick > WAKE_GAP_MS
    this.lastTick = now
    if (woke) this.settle()
    else if (!this.settling) this.fire('normal')
  }

  private settle(): void {
    clearTimeout(this.settling)
    this.settling = setTimeout(() => {
      this.settling = undefined
      this.fire('catch-up')
    }, SETTLE_MS)
    this.settling.unref()
  }

  private fire(mode: FireMode): void {
    this.fireDue(mode).catch((error: unknown) => log.error(`fireDue(${mode}) failed: ${String(error)}`))
  }
}
