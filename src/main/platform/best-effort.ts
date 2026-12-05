// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Logger } from './logger'

export async function bestEffort(log: Logger, label: string, fn: () => unknown): Promise<void> {
  try {
    await fn()
  } catch (e) {
    log.warn(`${label} threw (swallowed): ${e instanceof Error ? e.message : String(e)}`)
  }
}
