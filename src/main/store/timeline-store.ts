// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'path'
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, rmSync, statSync } from 'fs'
import type { FileChange, TimelineGloss, TimelinePoint, TimelinePointFile } from '@shared/protocol'
import { atomicWriteSync } from '../platform/atomic-write'
import { logger } from '../platform/logger'

const tmlog = logger('timeline-store')

export interface TimelinePointRecord {
  pointId: string
  sessionId: string
  sessionName: string
  checkpointUuid?: string | undefined
  at: number
  promptPreview: string
  files: FileChange[]
}

export interface TimelinePointSummary extends Omit<TimelinePointRecord, 'files'> {
  files: Array<Omit<FileChange, 'hunks'>>
}

interface StoredPoint {
  point: TimelinePointSummary
  offset: number
  length: number
}

const EMPTY_GLOSS: TimelineGloss = { state: 'none' }

const GLOSS_FLUSH_MS = 100

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000

const REPRUNE_INTERVAL_MS = 24 * 60 * 60 * 1000

const NEWLINE = 0x0a

export class TimelineStore {
  private readonly points = new Map<string, StoredPoint[]>()
  private readonly glosses = new Map<string, Record<string, TimelineGloss>>()
  private readonly glossFlushTimers = new Map<string, NodeJS.Timeout>()
  private readonly prunedAt = new Map<string, number>()

  constructor(private readonly dir: string) {}

  append(projectId: string, record: TimelinePointRecord): void {
    const points = this.load(projectId)
    if (Date.now() - (this.prunedAt.get(projectId) ?? 0) > REPRUNE_INTERVAL_MS)
      this.prune(projectId, points)
    const line = JSON.stringify(record)
    try {
      mkdirSync(this.dir, { recursive: true })
      const path = this.pointsPath(projectId)
      const offset = existsSync(path) ? statSync(path).size : 0
      appendFileSync(path, line + '\n', 'utf8')
      points.push({ point: summarize(record), offset, length: Buffer.byteLength(line) })
    } catch (err) {
      tmlog.error(`append failed for project ${projectId}:`, err)
    }
  }

  discard(projectId: string): void {
    this.points.delete(projectId)
    this.glosses.delete(projectId)
    this.prunedAt.delete(projectId)
    const t = this.glossFlushTimers.get(projectId)
    if (t) {
      clearTimeout(t)
      this.glossFlushTimers.delete(projectId)
    }
    try {
      rmSync(this.pointsPath(projectId), { force: true })
      rmSync(this.glossPath(projectId), { force: true })
    } catch (err) {
      tmlog.error(`discard failed for project ${projectId}:`, err)
    }
  }

  list(projectId: string): TimelinePointSummary[] {
    return this.load(projectId).map((p) => p.point)
  }

  find(projectId: string, pointId: string): TimelinePointRecord | undefined {
    const stored = this.load(projectId).find((p) => p.point.pointId === pointId)
    if (!stored) return undefined
    try {
      const line = readRange(this.pointsPath(projectId), stored.offset, stored.length)
      return JSON.parse(line.toString('utf8')) as TimelinePointRecord
    } catch (err) {
      tmlog.error(`point read failed for project ${projectId}:`, err)
      return undefined
    }
  }

  gloss(projectId: string, pointId: string): TimelineGloss {
    return this.loadGlosses(projectId)[pointId] ?? EMPTY_GLOSS
  }

  setGloss(projectId: string, pointId: string, gloss: Extract<TimelineGloss, { state: 'ready' | 'failed' }>): void {
    const all = this.loadGlosses(projectId)
    if (all[pointId]?.state === 'ready') return
    all[pointId] = gloss
    if (this.glossFlushTimers.has(projectId)) return
    const t = setTimeout(() => this.flushGloss(projectId), GLOSS_FLUSH_MS)
    t.unref?.()
    this.glossFlushTimers.set(projectId, t)
  }

  flushGlossWrites(): void {
    for (const projectId of [...this.glossFlushTimers.keys()]) this.flushGloss(projectId)
  }

  private flushGloss(projectId: string): void {
    const t = this.glossFlushTimers.get(projectId)
    if (t) clearTimeout(t)
    this.glossFlushTimers.delete(projectId)
    const all = this.glosses.get(projectId)
    if (!all) return
    try {
      mkdirSync(this.dir, { recursive: true })
      atomicWriteSync(this.glossPath(projectId), JSON.stringify(all, null, 2))
    } catch (err) {
      tmlog.error(`gloss write failed for project ${projectId}:`, err)
    }
  }

  toTimelinePoint(projectId: string, r: TimelinePointSummary, liveGloss?: TimelineGloss): TimelinePoint {
    const files: TimelinePointFile[] = r.files.map((f) => ({
      path: f.path,
      fileName: f.fileName,
      dir: f.dir,
      changeType: f.changeType,
      additions: f.additions,
      deletions: f.deletions,
      ...(f.outside ? { outside: true } : {})
    }))
    return {
      pointId: r.pointId,
      sessionId: r.sessionId,
      checkpointUuid: r.checkpointUuid,
      sessionName: r.sessionName,
      at: r.at,
      files,
      additions: files.reduce((n, f) => n + f.additions, 0),
      deletions: files.reduce((n, f) => n + f.deletions, 0),
      promptPreview: r.promptPreview,
      gloss: liveGloss ?? this.gloss(projectId, r.pointId)
    }
  }

  private pointsPath(projectId: string): string {
    return join(this.dir, `${projectId}.jsonl`)
  }

  private glossPath(projectId: string): string {
    return join(this.dir, `${projectId}.gloss.json`)
  }

  private load(projectId: string): StoredPoint[] {
    let cached = this.points.get(projectId)
    if (cached) return cached
    cached = this.readPoints(projectId)
    this.prune(projectId, cached)
    this.points.set(projectId, cached)
    return cached
  }

  private readPoints(projectId: string): StoredPoint[] {
    const out: StoredPoint[] = []
    let buf: Buffer
    try {
      if (!existsSync(this.pointsPath(projectId))) return out
      buf = readFileSync(this.pointsPath(projectId))
    } catch (err) {
      tmlog.error(`read failed for project ${projectId}:`, err)
      return out
    }
    for (let start = 0; start < buf.length; ) {
      const nl = buf.indexOf(NEWLINE, start)
      const end = nl < 0 ? buf.length : nl
      const stored = parseLine(buf, start, end)
      if (stored) out.push(stored)
      start = end + 1
    }
    return out
  }

  private prune(projectId: string, points: StoredPoint[]): void {
    this.prunedAt.set(projectId, Date.now())
    const cutoff = Date.now() - RETENTION_MS
    const firstKept = points.findIndex((p) => p.point.at >= cutoff)
    const pruned = firstKept < 0 ? points.length : firstKept
    if (pruned === 0) return
    const start = points[pruned]?.offset ?? Infinity
    points.splice(0, pruned)
    tmlog.debug(`pruned ${pruned} aged points for project ${projectId}`)
    if (this.rewriteTail(projectId, start)) for (const p of points) p.offset -= start
    this.pruneGlosses(projectId, points)
  }

  private rewriteTail(projectId: string, start: number): boolean {
    try {
      const path = this.pointsPath(projectId)
      const size = statSync(path).size
      atomicWriteSync(path, start < size ? readRange(path, start, size - start) : '')
      return true
    } catch (err) {
      tmlog.error(`prune rewrite failed for project ${projectId}:`, err)
      return false
    }
  }

  private pruneGlosses(projectId: string, points: StoredPoint[]): void {
    const glosses = this.loadGlosses(projectId)
    const keepIds = new Set(points.map((p) => p.point.pointId))
    let glossDropped = false
    for (const id of Object.keys(glosses))
      if (!keepIds.has(id)) {
        delete glosses[id]
        glossDropped = true
      }
    if (glossDropped) this.flushGloss(projectId)
  }

  private loadGlosses(projectId: string): Record<string, TimelineGloss> {
    let cached = this.glosses.get(projectId)
    if (cached) return cached
    cached = {}
    try {
      if (existsSync(this.glossPath(projectId))) {
        cached = JSON.parse(readFileSync(this.glossPath(projectId), 'utf8')) as Record<string, TimelineGloss>
      }
    } catch (err) {
      tmlog.error(`gloss read failed for project ${projectId}:`, err)
    }
    this.glosses.set(projectId, cached)
    return cached
  }
}

function summarize(record: TimelinePointRecord): TimelinePointSummary {
  return { ...record, files: record.files.map(({ hunks: _hunks, ...file }) => file) }
}

function parseLine(buf: Buffer, start: number, end: number): StoredPoint | undefined {
  const line = buf.toString('utf8', start, end)
  if (!line.trim()) return undefined
  try {
    return { point: summarize(JSON.parse(line) as TimelinePointRecord), offset: start, length: end - start }
  } catch {
    return undefined
  }
}

function readRange(path: string, offset: number, length: number): Buffer {
  const buf = Buffer.alloc(length)
  const fd = openSync(path, 'r')
  try {
    readSync(fd, buf, 0, length, offset)
  } finally {
    closeSync(fd)
  }
  return buf
}
