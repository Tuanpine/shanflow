// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'node:path'
import { mkdirSync, rmSync } from 'node:fs'
import { asideSpent, type AsideRecord, type AsideRecordExchange, type AsidesKept } from '@shared/protocol'
import type { AsideRecordStore } from '../ports'
import { atomicWriteSync, loadJsonFileSync } from '../platform/atomic-write'
import { logger } from '../platform/logger'

const log = logger('aside-records')

const EMPTY: AsidesKept = { records: [], deletedTokens: 0 }

const isRecord = (v: unknown): v is AsideRecord =>
  !!v && typeof v === 'object' && typeof (v as AsideRecord).id === 'string' && Array.isArray((v as AsideRecord).exchanges)

const settled = (x: AsideRecordExchange): AsideRecordExchange =>
  x.answer === undefined && !x.stopped && !x.failed ? { ...x, failed: true } : x

export class AsideRecordsStore implements AsideRecordStore {
  public constructor(private readonly root: string) {}

  public list(sessionId: string): AsidesKept {
    const kept = this.read(sessionId)
    return { ...kept, records: kept.records.map((r) => ({ ...r, exchanges: r.exchanges.map(settled) })) }
  }

  public save(sessionId: string, record: AsideRecord): void {
    const kept = this.read(sessionId)
    this.write(sessionId, { ...kept, records: [...kept.records.filter((r) => r.id !== record.id), record] })
  }

  public remove(sessionId: string, asideId: string): void {
    const kept = this.read(sessionId)
    const gone = kept.records.find((r) => r.id === asideId)
    if (!gone) return
    this.write(sessionId, { records: kept.records.filter((r) => r !== gone), deletedTokens: kept.deletedTokens + asideSpent(gone) })
  }

  public delete(sessionId: string): void {
    rmSync(this.file(sessionId), { force: true })
  }

  private write(sessionId: string, kept: AsidesKept): void {
    try {
      mkdirSync(this.root, { recursive: true })
      atomicWriteSync(this.file(sessionId), JSON.stringify(kept))
    } catch (e) {
      log.warn(`[${sessionId.slice(0, 8)}] save failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  private read(sessionId: string): AsidesKept {
    try {
      const loaded = loadJsonFileSync<unknown>(this.file(sessionId))
      if (!loaded.present) return EMPTY
      const v = loaded.value as Partial<AsidesKept> | unknown[]
      if (Array.isArray(v)) return { records: v.filter(isRecord), deletedTokens: 0 }
      const records = Array.isArray(v?.records) ? v.records.filter(isRecord) : []
      return { records, deletedTokens: typeof v?.deletedTokens === 'number' ? v.deletedTokens : 0 }
    } catch {
      return EMPTY
    }
  }

  private file(sessionId: string): string {
    return join(this.root, `${sessionId.replace(/[^a-zA-Z0-9_-]/g, '-')}.json`)
  }
}
