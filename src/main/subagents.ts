// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, rmSync } from 'fs'
import { appendFile } from 'fs/promises'
import type { HistoryItem, SubAgentMeta } from '@shared/protocol'
import { parseSubAgentRuns, parseSubAgentMeta, readTranscript } from './history/history'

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

export function recordSubAgentMessage(agentSessionId: string, raw: unknown): void {
  if (!agentSessionId) return
  const stamped = { ...(raw as Record<string, unknown>), _capturedAt: Date.now() }
  const line = JSON.stringify(stamped) + '\n'
  const f = file(agentSessionId)
  const next = (writeChains.get(f) ?? Promise.resolve())
    .catch(() => {})
    .then(() => appendFile(f, line, 'utf8'))
    .catch(() => {
    })
  writeChains.set(f, next)
  void next.then(() => {
    if (writeChains.get(f) === next) writeChains.delete(f)
  })
}

export function getSubAgentRuns(agentSessionId: string): Record<string, HistoryItem[]> {
  if (!agentSessionId) return {}
  const f = file(agentSessionId)
  if (!existsSync(f)) return {}
  try {
    return parseSubAgentRuns(readTranscript(f))
  } catch {
    return {}
  }
}

export function getSubAgentMeta(agentSessionId: string): Record<string, SubAgentMeta> {
  if (!agentSessionId) return {}
  const f = file(agentSessionId)
  if (!existsSync(f)) return {}
  try {
    return parseSubAgentMeta(readTranscript(f))
  } catch {
    return {}
  }
}

export function deleteSubAgentRuns(agentSessionId: string): void {
  if (!agentSessionId) return
  const f = file(agentSessionId)
  try {
    rmSync(f, { force: true })
  } catch {
  }
  pathCache.delete(agentSessionId)
  writeChains.delete(f)
}
