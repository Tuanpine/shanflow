// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { homedir } from 'os'
import { join } from 'path'
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { encodeProjectDir } from './transcript'

const sessionsDir = join(homedir(), '.claude', 'sessions')

const ACTIVE_WINDOW_MS = 90_000

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM'
  }
}

function transcriptPath(cwd: string, sessionId: string): string {
  return join(homedir(), '.claude', 'projects', encodeProjectDir(cwd), `${sessionId}.jsonl`)
}

function recentlyActive(transcript: string | undefined): boolean {
  if (!transcript) return true
  try {
    return Date.now() - statSync(transcript).mtimeMs <= ACTIVE_WINDOW_MS
  } catch {
    return false
  }
}

const parsedPidFiles = new Map<string, { pid: number; sessionId: string; transcript?: string } | null>()

export function runningAgentSessionIds(): string[] {
  if (!existsSync(sessionsDir)) return []
  const out = new Set<string>()
  let files: string[]
  try {
    files = readdirSync(sessionsDir).filter((f) => f.endsWith('.json'))
  } catch {
    return []
  }
  const names = new Set(files)
  for (const k of parsedPidFiles.keys()) if (!names.has(k)) parsedPidFiles.delete(k)
  for (const f of files) {
    let entry = parsedPidFiles.get(f)
    if (entry === undefined) {
      let obj: { sessionId?: unknown; pid?: unknown; cwd?: unknown }
      try {
        obj = JSON.parse(readFileSync(join(sessionsDir, f), 'utf8'))
      } catch {
        continue
      }
      entry =
        typeof obj?.sessionId === 'string' && typeof obj.pid === 'number'
          ? {
              pid: obj.pid,
              sessionId: obj.sessionId,
              ...(typeof obj.cwd === 'string'
                ? { transcript: transcriptPath(obj.cwd, obj.sessionId) }
                : {})
            }
          : null
      parsedPidFiles.set(f, entry)
    }
    if (entry && isAlive(entry.pid) && recentlyActive(entry.transcript)) out.add(entry.sessionId)
  }
  return [...out]
}

export const SESSIONS_DIR = sessionsDir
