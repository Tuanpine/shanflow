// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CompactFacts, FactsFile } from './facts-cache'

export interface ScanRequest {
  id: number
  file: FactsFile
  cacheDir: string | null
}

export type ScanResponse = { ready: true } | { id: number; facts: CompactFacts } | { id: number; error: string }
