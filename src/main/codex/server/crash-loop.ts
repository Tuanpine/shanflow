// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../../platform/logger'

const CRASH_LOOP_EXITS = 3
const CRASH_LOOP_WINDOW_MS = 60_000
const CRASH_LOOP_COOLDOWN_MS = 60_000

const log = logger('codex/supervisor')

export class CrashLoop {
  private recentMs: number[] = []
  private untilMs = 0

  public cooling(): boolean {
    return Date.now() < this.untilMs
  }

  public reset(): void {
    this.untilMs = 0
    this.recentMs = []
  }

  public record(code: number | null, signal: NodeJS.Signals | null): void {
    const now = Date.now()
    log.warn(`codex app-server exited unexpectedly (code ${code}, signal ${signal})`)
    this.recentMs = [...this.recentMs.filter((t) => now - t < CRASH_LOOP_WINDOW_MS), now]
    if (this.recentMs.length < CRASH_LOOP_EXITS) return
    log.error(`codex app-server crash loop: ${CRASH_LOOP_EXITS} exits within ${CRASH_LOOP_WINDOW_MS}ms`)
    this.untilMs = now + CRASH_LOOP_COOLDOWN_MS
    this.recentMs = []
  }
}
