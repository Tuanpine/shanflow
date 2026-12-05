// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'fs'
import { appendFile } from 'fs/promises'

let dirReady = false

function dir(): string {
  const d = join(app.getPath('userData'), 'interrupted')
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

export function recordInterruptedPartial(agentSessionId: string, id: string, text: string): void {
  if (!agentSessionId || !id || !text.trim()) return
  const line = JSON.stringify({ id, text }) + '\n'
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

export function getInterruptedPartials(agentSessionId: string): Record<string, string> {
  if (!agentSessionId) return {}
  const f = file(agentSessionId)
  if (!existsSync(f)) return {}
  const out: Record<string, string> = {}
  try {
    for (const line of readFileSync(f, 'utf8').split('\n')) {
      if (!line.trim()) continue
      const obj = JSON.parse(line)
      if (obj && typeof obj.id === 'string' && typeof obj.text === 'string') out[obj.id] = obj.text
    }
  } catch {
    return {}
  }
  return out
}

export function copyInterruptedPartials(fromAgentSessionId: string, toAgentSessionId: string): void {
  for (const [id, text] of Object.entries(getInterruptedPartials(fromAgentSessionId))) {
    recordInterruptedPartial(toAgentSessionId, id, text)
  }
}

export function deleteInterruptedPartials(agentSessionId: string): void {
  if (!agentSessionId) return
  const f = file(agentSessionId)
  try {
    rmSync(f, { force: true })
  } catch {
  }
  pathCache.delete(agentSessionId)
  writeChains.delete(f)
}
