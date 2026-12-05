// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { join } from 'path'
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'fs'
import type { PermissionMode } from '@shared/protocol'

export interface PlanDecisionEntry {
  toolUseId: string
  mode: PermissionMode
  resolution: 'auto' | 'approved'
  at: number
}

let dirReady = false
function dir(): string {
  const d = join(app.getPath('userData'), 'plan-decision-sidecar')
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

export function recordPlanDecision(agentSessionId: string, entry: PlanDecisionEntry): void {
  if (!agentSessionId || !entry.toolUseId) return
  try {
    appendFileSync(file(agentSessionId), JSON.stringify(entry) + '\n', 'utf8')
  } catch {
  }
}

export function loadPlanDecisions(agentSessionId: string): Map<string, PlanDecisionEntry> {
  let raw: string
  try {
    const f = file(agentSessionId)
    if (!existsSync(f)) return new Map()
    raw = readFileSync(f, 'utf8')
  } catch {
    return new Map()
  }
  const entries = new Map<string, PlanDecisionEntry>()
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    try {
      const e = JSON.parse(line) as PlanDecisionEntry
      if (
        typeof e.toolUseId === 'string' &&
        e.toolUseId &&
        typeof e.mode === 'string' &&
        (e.resolution === 'auto' || e.resolution === 'approved') &&
        typeof e.at === 'number'
      ) {
        entries.set(e.toolUseId, e)
      }
    } catch {
    }
  }
  return entries
}

export function discardPlanDecisions(agentSessionId: string): void {
  try {
    const f = file(agentSessionId)
    if (existsSync(f)) rmSync(f)
  } catch {
  }
}
