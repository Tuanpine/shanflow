// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'fs'
import { appendFile } from 'fs/promises'
import type { FrameContentBlock } from '../history/transcript-frame'

export interface ThinkingRecord {
  messageId: string
  thinkingOrdinal: number
  text: string
  ms: number
}

export type ThinkingSidecar = Map<string, { text: string; ms: number }>

function keyOf(messageId: string, ordinal: number): string {
  return `${messageId}:${ordinal}`
}

let dirReady = false
function dir(): string {
  const d = join(app.getPath('userData'), 'thinking-sidecar')
  if (!dirReady) {
    if (!existsSync(d)) mkdirSync(d, { recursive: true })
    dirReady = true
  }
  return d
}

const pathCache = new Map<string, string>()
function file(sessionId: string): string {
  const cached = pathCache.get(sessionId)
  if (cached) return cached
  const safe = sessionId.replace(/[^a-zA-Z0-9_-]/g, '-')
  const p = join(dir(), `${safe}.jsonl`)
  pathCache.set(sessionId, p)
  return p
}

const writeChains = new Map<string, Promise<void>>()

export function recordThinking(sessionId: string, rec: ThinkingRecord): void {
  if (!sessionId || !rec.messageId || !rec.text.trim()) return
  try {
    const line = JSON.stringify(rec) + '\n'
    const f = file(sessionId)
    const next = (writeChains.get(f) ?? Promise.resolve())
      .catch(() => {})
      .then(() => appendFile(f, line, 'utf8'))
      .catch(() => {})
    writeChains.set(f, next)
  } catch {
  }
}

let last: { sessionId: string; size: number; mtimeMs: number; map: ThinkingSidecar } | undefined

export function loadThinkingSidecar(sessionId: string): ThinkingSidecar {
  try {
    const f = file(sessionId)
    const st = statSync(f, { throwIfNoEntry: false })
    if (!st) return new Map()
    if (last?.sessionId === sessionId && last.size === st.size && last.mtimeMs === st.mtimeMs) return last.map
    last = { sessionId, size: st.size, mtimeMs: st.mtimeMs, map: parseSidecar(readFileSync(f, 'utf8')) }
    return last.map
  } catch {
    return new Map()
  }
}

function parseSidecar(raw: string): ThinkingSidecar {
  const map: ThinkingSidecar = new Map()
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    try {
      const r = JSON.parse(line) as ThinkingRecord
      if (typeof r.messageId === 'string' && typeof r.thinkingOrdinal === 'number' && typeof r.text === 'string')
        map.set(keyOf(r.messageId, r.thinkingOrdinal), { text: r.text, ms: typeof r.ms === 'number' ? r.ms : 0 })
    } catch {
    }
  }
  return map
}

export function hydrateThinking(
  block: Pick<FrameContentBlock, 'thinking'>,
  sidecar: ThinkingSidecar,
  messageId: string,
  thinkingOrdinal: number
): { text: string; ms: number } {
  const repair = sidecar.get(keyOf(messageId, thinkingOrdinal))
  const sdk = block.thinking
  const text = typeof sdk === 'string' && sdk.trim() ? sdk : repair?.text ?? ''
  return { text, ms: repair?.ms ?? 0 }
}

export function discardThinkingSidecar(sessionId: string): void {
  if (last?.sessionId === sessionId) last = undefined
  try {
    const f = file(sessionId)
    if (existsSync(f)) rmSync(f)
  } catch {
  }
}
