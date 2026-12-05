// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { StoredNestRecord } from '@shared/protocol'

export interface NestRecordStore {
  append(sessionId: string, record: StoredNestRecord): void
  list(sessionId: string): StoredNestRecord[]
  delete(sessionId: string): void
}
