// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { readFileSync } from 'fs'
import { rename, writeFile } from 'fs/promises'
import { usageFilterKey, type UsageFilters, type UsageStats } from '@shared/protocol'
import { logger } from '../platform/logger'

const log = logger('usage-cache')

const FORMAT = 1
const KEEP = 8
const SAVE_DELAY_MS = 1000

interface CacheFile {
  version: string
  entries: [string, UsageStats][]
}

const isEntry = (e: unknown): e is [string, UsageStats] =>
  Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'object' && e[1] !== null

function readEntries(file: string, version: string): [string, UsageStats][] {
  try {
    const data = JSON.parse(readFileSync(file, 'utf8')) as CacheFile | null
    return data?.version === version && Array.isArray(data.entries) ? data.entries.filter(isEntry) : []
  } catch {
    return []
  }
}

export class UsageStatsCache {
  private entries: Map<string, UsageStats> | undefined
  private timer: NodeJS.Timeout | undefined
  private writing: Promise<void> = Promise.resolve()
  private readonly version: string

  public constructor(
    private readonly file: string,
    appVersion: string
  ) {
    this.version = `${FORMAT}/${appVersion}`
  }

  public get(filters?: UsageFilters): UsageStats | null {
    return this.load().get(usageFilterKey(filters)) ?? null
  }

  public async remember(filters: UsageFilters | undefined, fresh: Promise<UsageStats>): Promise<UsageStats> {
    const stats = await fresh
    this.put(filters, stats)
    return stats
  }

  public put(filters: UsageFilters | undefined, stats: UsageStats): void {
    const entries = this.load()
    const key = usageFilterKey(filters)
    entries.delete(key)
    entries.set(key, stats)
    for (const old of entries.keys()) if (entries.size > KEEP) entries.delete(old)
    if (this.timer) return
    this.timer = setTimeout(() => void this.flush(), SAVE_DELAY_MS)
    this.timer.unref?.()
  }

  public flush(): Promise<void> {
    clearTimeout(this.timer)
    this.timer = undefined
    const data: CacheFile = { version: this.version, entries: [...this.load()] }
    const json = JSON.stringify(data)
    this.writing = this.writing.then(() => this.write(json))
    return this.writing
  }

  private load(): Map<string, UsageStats> {
    this.entries ??= new Map(readEntries(this.file, this.version))
    return this.entries
  }

  private async write(json: string): Promise<void> {
    const tmp = `${this.file}.tmp`
    try {
      await writeFile(tmp, json)
      await rename(tmp, this.file)
    } catch (e) {
      log.warn(`usage stats not cached: ${e instanceof Error ? e.message : e}`)
    }
  }
}
