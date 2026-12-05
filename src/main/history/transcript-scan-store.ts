// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { readFileSync, renameSync, writeFileSync } from 'fs'
import { logger } from '../platform/logger'
import { SCAN_FORMAT, type ScanEntry, type ScanTotals } from './transcript-scan'

const slog = logger('transcript-scan')

const SAVE_DELAY_MS = 3000

interface ScanFile {
  version: number
  files: Record<string, ScanEntry>
}

const optString = (v: unknown): boolean => v === undefined || typeof v === 'string'

function isTotals(t: unknown): t is ScanTotals {
  const o = t as ScanTotals | null
  return typeof o === 'object' && o !== null && Number.isFinite(o.convo) && Number.isFinite(o.sidechain) &&
    optString(o.aiTitle) && optString(o.customTitle) && optString(o.firstPrompt)
}

function isEntry(e: unknown): e is ScanEntry {
  const o = e as ScanEntry | null
  return typeof o === 'object' && o !== null && Number.isFinite(o.size) && Number.isFinite(o.mtimeMs) &&
    Number.isFinite(o.offset) && typeof o.fingerprint === 'string' && isTotals(o.totals) &&
    (o.pending === undefined || isTotals(o.pending))
}

export class ScanStore {
  private dirty: Map<string, ScanEntry> | undefined
  private timer: NodeJS.Timeout | undefined

  public constructor(private readonly file: string) {}

  public load(): Map<string, ScanEntry> {
    const entries = new Map<string, ScanEntry>()
    try {
      const data = JSON.parse(readFileSync(this.file, 'utf8')) as ScanFile
      if (data?.version !== SCAN_FORMAT) return entries
      for (const [file, entry] of Object.entries(data.files)) if (isEntry(entry)) entries.set(file, entry)
    } catch {
      return new Map()
    }
    return entries
  }

  public changed(entries: Map<string, ScanEntry>): void {
    this.dirty = entries
    if (this.timer) return
    this.timer = setTimeout(() => this.flush(), SAVE_DELAY_MS)
    this.timer.unref?.()
  }

  public flush(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = undefined
    if (!this.dirty) return
    const data: ScanFile = { version: SCAN_FORMAT, files: Object.fromEntries(this.dirty) }
    this.dirty = undefined
    const tmp = `${this.file}.tmp`
    try {
      writeFileSync(tmp, JSON.stringify(data))
      renameSync(tmp, this.file)
    } catch (e) {
      slog.warn(`scan state not saved: ${e instanceof Error ? e.message : e}`)
    }
  }
}
