// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserHistoryEntry } from '@shared/protocol'

export interface BrowserHistoryRows {
  load(projectPath: string): BrowserHistoryEntry[]
  save(projectPath: string, rows: readonly BrowserHistoryEntry[]): void
  drop(projectPath: string): void
}
