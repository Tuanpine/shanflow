// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, readFileSync } from 'fs'
import type { StoredUsage, UsageStore } from '../../ports'
import { atomicWriteSync } from '../../platform/atomic-write'
import { logger } from '../../platform/logger'
import { emptyUsage } from '../usage-ledger'

const log = logger('analytics/store')

const isStoredUsage = (v: unknown): v is StoredUsage =>
  typeof v === 'object' && v !== null && Array.isArray((v as StoredUsage).tally?.events)

export class JsonUsageStore implements UsageStore {
  public constructor(private readonly file: string) {}

  public load(): StoredUsage {
    try {
      if (!existsSync(this.file)) return emptyUsage()
      const parsed: unknown = JSON.parse(readFileSync(this.file, 'utf8'))
      if (isStoredUsage(parsed)) return parsed
    } catch (e) {
      log.warn(`usage ledger unreadable, starting empty: ${String(e)}`)
    }
    return emptyUsage()
  }

  public save(state: StoredUsage): void {
    try {
      atomicWriteSync(this.file, JSON.stringify(state))
    } catch (e) {
      log.error(`usage ledger write failed: ${String(e)}`)
    }
  }
}
