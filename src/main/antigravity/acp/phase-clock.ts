// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Logger } from '../../platform/logger'

export class PhaseClock {
  private readonly at = Date.now()
  private readonly marks = new Map<string, number>()

  public constructor(
    private readonly label: string,
    private readonly log: Logger
  ) {}

  public mark(phase: string): void {
    if (!this.marks.has(phase)) this.marks.set(phase, Date.now() - this.at)
  }

  public report(sessionId: string): void {
    const marks = [...this.marks].map(([phase, ms]) => `${phase} ${ms} ms`)
    this.log.info(`[${sessionId.slice(0, 8)}] ${this.label}: ${[...marks, `ended ${Date.now() - this.at} ms`].join(', ')}`)
  }
}
