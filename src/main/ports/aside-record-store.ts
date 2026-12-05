// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsideRecord, AsidesKept } from '@shared/protocol'

export interface AsideRecordStore {
  list(sessionId: string): AsidesKept
  save(sessionId: string, record: AsideRecord): void
  remove(sessionId: string, asideId: string): void
  delete(sessionId: string): void
}
