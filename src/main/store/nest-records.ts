// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'path'
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'fs'
import type { StoredNestRecord } from '@shared/protocol'
import type { NestRecordStore } from '../ports'
import { logger } from '../platform/logger'

const log = logger('nest-records')

const PEER_KINDS: ReadonlySet<string> = new Set<StoredNestRecord['kind']>(['reported', 'detached-child', 'detached-from'])

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isRecord(value: unknown): value is StoredNestRecord {
  if (!isObject(value) || typeof value.at !== 'number') return false
  if (value.kind === 'schedule') return isObject(value.note) && typeof value.note.kind === 'string'
  if (value.kind === 'report-in') return isObject(value.row) && typeof value.row.childId === 'string' && typeof value.row.gist === 'string'
  return typeof value.kind === 'string' && PEER_KINDS.has(value.kind) && typeof value.peerId === 'string' && typeof value.peerTitle === 'string'
}

export class NestRecordsStore implements NestRecordStore {
  public constructor(private readonly root: string) {}

  public append(sessionId: string, record: StoredNestRecord): void {
    try {
      mkdirSync(this.root, { recursive: true })
      appendFileSync(this.file(sessionId), `${JSON.stringify(record)}\n`, 'utf8')
    } catch (e) {
      log.warn(`[${sessionId.slice(0, 8)}] append failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  public list(sessionId: string): StoredNestRecord[] {
    const file = this.file(sessionId)
    if (!existsSync(file)) return []
    let raw: string
    try {
      raw = readFileSync(file, 'utf8')
    } catch {
      return []
    }
    return raw.split('\n').flatMap((line) => {
      if (!line.trim()) return []
      try {
        const parsed: unknown = JSON.parse(line)
        return isRecord(parsed) ? [parsed] : []
      } catch {
        return []
      }
    })
  }

  public delete(sessionId: string): void {
    rmSync(this.file(sessionId), { force: true })
  }

  private file(sessionId: string): string {
    return join(this.root, `${sessionId.replace(/[^a-zA-Z0-9_-]/g, '-')}.jsonl`)
  }
}
