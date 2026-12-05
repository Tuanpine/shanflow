// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalEntry } from './terminal-manager'

const POLL_MS = 150
const FOREGROUND_GRACE_MS = 600
const FOREGROUND_QUIET_MS = 300
export const OUTPUT_QUIET_MS = 1500

export interface RunStart {
  at: number
  started: number
  finished: number
}

class Completion {
  private sawForeground = false

  public constructor(
    private readonly e: TerminalEntry,
    private readonly start: RunStart
  ) {}

  public done(now: number): boolean {
    const { e, start } = this
    if (e.exit) return true
    const marks = e.marks
    if (marks.tracked) return marks.finished > start.finished && !marks.running
    const foreground = e.pty.busy()
    if (foreground === undefined) return now - start.at >= OUTPUT_QUIET_MS && !e.out.printedWithin(OUTPUT_QUIET_MS, now)
    if (foreground) this.sawForeground = true
    if (this.sawForeground) return !foreground
    return now - start.at >= FOREGROUND_GRACE_MS && !e.out.printedWithin(FOREGROUND_QUIET_MS, now)
  }
}

export function awaitCompletion(
  e: TerminalEntry,
  start: RunStart,
  opts: { timeoutMs: number; signal: AbortSignal }
): Promise<boolean> {
  const completion = new Completion(e, start)
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      const now = Date.now()
      const done = completion.done(now)
      if (!done && !opts.signal.aborted && now - start.at < opts.timeoutMs) return
      clearInterval(timer)
      resolve(done)
    }, POLL_MS)
  })
}
