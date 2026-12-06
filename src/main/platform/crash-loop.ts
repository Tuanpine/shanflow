// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from './logger'

const CRASH_LOOP_EXITS = 3
const CRASH_LOOP_WINDOW_MS = 60_000
const CRASH_LOOP_COOLDOWN_MS = 60_000

export class CrashLoop {
  private recentMs: number[] = []
  private untilMs = 0
  private readonly log: ReturnType<typeof logger>

  public constructor(
    private readonly label: string,
    scope: string
  ) {
    this.log = logger(scope)
  }

  public cooling(): boolean {
    return Date.now() < this.untilMs
  }

  public reset(): void {
    this.untilMs = 0
    this.recentMs = []
  }

  public record(code: number | null, signal: NodeJS.Signals | null): void {
    const now = Date.now()
    this.log.warn(`${this.label} exited unexpectedly (code ${code}, signal ${signal})`)
    this.recentMs = [...this.recentMs.filter((t) => now - t < CRASH_LOOP_WINDOW_MS), now]
    if (this.recentMs.length < CRASH_LOOP_EXITS) return
    this.log.error(`${this.label} crash loop: ${CRASH_LOOP_EXITS} exits within ${CRASH_LOOP_WINDOW_MS}ms`)
    this.untilMs = now + CRASH_LOOP_COOLDOWN_MS
    this.recentMs = []
  }
}
