// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { join } from 'path'
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'fs'
import type { AnsweredQuestionEntry } from './ports'

let dirReady = false

function dir(): string {
  const d = join(app.getPath('userData'), 'answered-questions')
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

export function recordAnsweredQuestion(agentSessionId: string, entry: AnsweredQuestionEntry): void {
  if (!agentSessionId || !entry.toolUseId) return
  try {
    appendFileSync(file(agentSessionId), JSON.stringify(entry) + '\n', 'utf8')
  } catch {}
}

const isEntry = (e: Partial<AnsweredQuestionEntry> | null): e is AnsweredQuestionEntry =>
  !!e &&
  typeof e.toolUseId === 'string' &&
  Array.isArray(e.questions) &&
  (e.answers === null || Array.isArray(e.answers))

export function getAnsweredQuestions(agentSessionId: string): AnsweredQuestionEntry[] {
  if (!agentSessionId) return []
  const f = file(agentSessionId)
  if (!existsSync(f)) return []
  const out: AnsweredQuestionEntry[] = []
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!line.trim()) continue
    try {
      const e = JSON.parse(line) as Partial<AnsweredQuestionEntry> | null
      if (isEntry(e)) out.push(e)
    } catch {
    }
  }
  return out
}

export function copyAnsweredQuestions(fromAgentSessionId: string, toAgentSessionId: string): void {
  for (const entry of getAnsweredQuestions(fromAgentSessionId)) recordAnsweredQuestion(toAgentSessionId, entry)
}

export function deleteAnsweredQuestions(agentSessionId: string): void {
  if (!agentSessionId) return
  const f = file(agentSessionId)
  try {
    rmSync(f, { force: true })
  } catch {}
  pathCache.delete(agentSessionId)
}
