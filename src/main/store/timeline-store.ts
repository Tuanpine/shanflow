// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'path'
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'fs'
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

const EMPTY_GLOSS: TimelineGloss = { state: 'none' }

const GLOSS_FLUSH_MS = 100

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000

const REPRUNE_INTERVAL_MS = 24 * 60 * 60 * 1000

export class TimelineStore {
  private readonly points = new Map<string, TimelinePointRecord[]>()
  private readonly glosses = new Map<string, Record<string, TimelineGloss>>()
  private readonly glossFlushTimers = new Map<string, NodeJS.Timeout>()
  private readonly prunedAt = new Map<string, number>()

  constructor(private readonly dir: string) {}

  append(projectId: string, record: TimelinePointRecord): void {
    const points = this.load(projectId)
    if (Date.now() - (this.prunedAt.get(projectId) ?? 0) > REPRUNE_INTERVAL_MS)
      this.prune(projectId, points)
    points.push(record)
    try {
      mkdirSync(this.dir, { recursive: true })
      appendFileSync(this.pointsPath(projectId), JSON.stringify(record) + '\n', 'utf8')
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

  list(projectId: string): TimelinePointRecord[] {
    return [...this.load(projectId)]
  }

  find(projectId: string, pointId: string): TimelinePointRecord | undefined {
    return this.load(projectId).find((p) => p.pointId === pointId)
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

  toTimelinePoint(projectId: string, r: TimelinePointRecord, liveGloss?: TimelineGloss): TimelinePoint {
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

  private load(projectId: string): TimelinePointRecord[] {
    let cached = this.points.get(projectId)
    if (cached) return cached
    cached = []
    try {
      if (existsSync(this.pointsPath(projectId))) {
        for (const line of readFileSync(this.pointsPath(projectId), 'utf8').split('\n')) {
          if (!line.trim()) continue
          try {
            cached.push(JSON.parse(line) as TimelinePointRecord)
          } catch {
          }
        }
      }
    } catch (err) {
      tmlog.error(`read failed for project ${projectId}:`, err)
    }
    this.prune(projectId, cached)
    this.points.set(projectId, cached)
    return cached
  }

  private prune(projectId: string, points: TimelinePointRecord[]): void {
    this.prunedAt.set(projectId, Date.now())
    const cutoff = Date.now() - RETENTION_MS
    const keep = points.filter((p) => p.at >= cutoff)
    if (keep.length === points.length) return
    const pruned = points.length - keep.length
    points.splice(0, points.length, ...keep)
    tmlog.debug(`pruned ${pruned} aged points for project ${projectId}`)
    try {
      mkdirSync(this.dir, { recursive: true })
      atomicWriteSync(
        this.pointsPath(projectId),
        keep.map((p) => JSON.stringify(p)).join('\n') + (keep.length ? '\n' : '')
      )
    } catch (err) {
      tmlog.error(`prune rewrite failed for project ${projectId}:`, err)
    }
    const glosses = this.loadGlosses(projectId)
    const keepIds = new Set(keep.map((p) => p.pointId))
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
