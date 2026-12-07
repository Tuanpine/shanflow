// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, rmSync, statSync } from 'fs'
import { appendFile, readdir, stat } from 'fs/promises'
import type { HistoryItem, SubAgentMeta } from '@shared/protocol'
import { readTranscript } from './history/history'
import { MAX_READ_BYTES, readTrailing } from './transcript'
import { atomicWriteSync } from './platform/atomic-write'
import { SubAgentSidecarParser, type SubAgentSidecar } from './history/subagent-transcripts'

let dirReady = false

function dir(): string {
  const d = join(app.getPath('userData'), 'subagents')
  if (!dirReady) {
    if (!existsSync(d)) mkdirSync(d, { recursive: true })
    dirReady = true
  }
  return d
}

const pathCache = new Map<string, string>()

function file(agentSessionId: string): string {
  const cached = pathCache.get(agentSessionId)
  if (cached) return cached
  const safe = agentSessionId.replace(/[^a-zA-Z0-9_-]/g, '-')
  const p = join(dir(), `${safe}.jsonl`)
  pathCache.set(agentSessionId, p)
  return p
}

const writeChains = new Map<string, Promise<void>>()

function chain(f: string, task: () => Promise<void> | void): Promise<void> {
  const next = (writeChains.get(f) ?? Promise.resolve())
    .catch(() => {})
    .then(task)
    .catch(() => {
    })
  writeChains.set(f, next)
  void next.then(() => {
    if (writeChains.get(f) === next) writeChains.delete(f)
  })
  return next
}

export function recordSubAgentMessage(agentSessionId: string, raw: unknown): void {
  if (!agentSessionId) return
  const stamped = { ...(raw as Record<string, unknown>), _capturedAt: Date.now() }
  const line = JSON.stringify(stamped) + '\n'
  const f = file(agentSessionId)
  void chain(f, () => appendFile(f, line, 'utf8'))
}

const TRIM_AT = 2 * MAX_READ_BYTES

function trimIfLarge(f: string, size: number): Promise<void> | undefined {
  if (size <= TRIM_AT) return undefined
  return chain(f, () => atomicWriteSync(f, readTrailing(f, MAX_READ_BYTES).raw))
}

export async function trimSubAgentSidecars(): Promise<void> {
  const d = dir()
  for (const name of await readdir(d)) {
    if (!name.endsWith('.jsonl')) continue
    const f = join(d, name)
    const st = await stat(f).catch(() => undefined)
    if (st) await trimIfLarge(f, st.size)
  }
}

interface CachedSidecar extends SubAgentSidecar {
  size: number
  mtimeMs: number
  parser: SubAgentSidecarParser
}

const MAX_CACHED = 4
const cache = new Map<string, CachedSidecar>()

function readSidecar(agentSessionId: string): SubAgentSidecar | undefined {
  if (!agentSessionId) return undefined
  const f = file(agentSessionId)
  try {
    const st = statSync(f, { throwIfNoEntry: false })
    if (!st) return undefined
    let entry = cache.get(f)
    cache.delete(f)
    if (!entry || entry.size !== st.size || entry.mtimeMs !== st.mtimeMs) {
      const parser = entry?.parser ?? new SubAgentSidecarParser()
      entry = { ...parser.parse(readTranscript(f)), size: st.size, mtimeMs: st.mtimeMs, parser }
      void trimIfLarge(f, st.size)
    }
    cache.set(f, entry)
    for (const k of cache.keys()) {
      if (cache.size <= MAX_CACHED) break
      cache.delete(k)
    }
    return entry
  } catch {
    return undefined
  }
}

export function getSubAgentRuns(agentSessionId: string): Record<string, HistoryItem[]> {
  return readSidecar(agentSessionId)?.runs ?? {}
}

export function getSubAgentMeta(agentSessionId: string): Record<string, SubAgentMeta> {
  return readSidecar(agentSessionId)?.meta ?? {}
}

export function deleteSubAgentRuns(agentSessionId: string): void {
  if (!agentSessionId) return
  const f = file(agentSessionId)
  try {
    rmSync(f, { force: true })
  } catch {
  }
  cache.delete(f)
  pathCache.delete(agentSessionId)
  writeChains.delete(f)
}
