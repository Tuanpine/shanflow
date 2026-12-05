// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'path'
import { readdirSync, statSync, type Dirent } from 'fs'
import { projectTranscriptsDir } from '../transcript'
import { yieldToEventLoop, type SessionFacts } from './transcript-facts'
import { hydrateFacts } from './facts-cache'
import { InProcessFactsScanner, type FactsScanner } from './facts-scanner'

interface TranscriptFile {
  path: string
  mtimeMs: number
  size: number
  tokensOnly: boolean
}

export interface SessionTranscripts {
  agentSessionId: string
  main: TranscriptFile
  sidecars: TranscriptFile[]
}

function statFile(path: string, tokensOnly: boolean): TranscriptFile | null {
  try {
    const st = statSync(path)
    if (!st.isFile() || st.size === 0) return null
    return { path, mtimeMs: st.mtimeMs, size: st.size, tokensOnly }
  } catch {
    return null
  }
}

function listDir(dir: string): Dirent[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
}

function agentFiles(dir: string): TranscriptFile[] {
  return listDir(dir)
    .filter((e) => e.name.startsWith('agent-') && e.name.endsWith('.jsonl'))
    .map((e) => statFile(join(dir, e.name), true))
    .filter((f): f is TranscriptFile => f !== null)
}

function sidecarFiles(sessionDir: string): TranscriptFile[] {
  const dir = join(sessionDir, 'subagents')
  const runs = join(dir, 'workflows')
  const workflowAgents = listDir(runs)
    .filter((e) => e.isDirectory())
    .flatMap((e) => agentFiles(join(runs, e.name)))
  return [...agentFiles(dir), ...workflowAgents]
}

export async function projectTranscripts(projectPath: string, breathe: () => Promise<void>): Promise<SessionTranscripts[]> {
  const dir = projectTranscriptsDir(projectPath)
  const entries = listDir(dir)
  const subdirs = new Set(entries.filter((e) => e.isDirectory()).map((e) => e.name))
  const out: SessionTranscripts[] = []
  for (const e of entries) {
    if (!e.name.endsWith('.jsonl') || e.name.startsWith('agent-')) continue
    const main = statFile(join(dir, e.name), false)
    if (!main) continue
    const agentSessionId = e.name.replace(/\.jsonl$/, '')
    const sidecars = subdirs.has(agentSessionId) ? sidecarFiles(join(dir, agentSessionId)) : []
    out.push({ agentSessionId, main, sidecars })
    await breathe()
  }
  return out
}

const FILE_CACHE_MAX = 16_384

interface CacheEntry {
  mtimeMs: number
  size: number
  facts: SessionFacts
}
const fileCache = new Map<string, CacheEntry>()

let scanner: FactsScanner = new InProcessFactsScanner(null)

export function configureFactsScanner(next: FactsScanner): void {
  scanner = next
}

function touchCache(path: string, entry: CacheEntry): void {
  fileCache.delete(path)
  fileCache.set(path, entry)
  for (const k of fileCache.keys()) {
    if (fileCache.size <= FILE_CACHE_MAX) break
    fileCache.delete(k)
  }
}

function cachedFacts(file: TranscriptFile): SessionFacts | null {
  const hit = fileCache.get(file.path)
  if (!hit || hit.mtimeMs !== file.mtimeMs || hit.size !== file.size) return null
  touchCache(file.path, hit)
  return hit.facts
}

const emptyFacts = (): SessionFacts => ({
  cycles: [{ prompts: 0, closedAt: null, model: null }],
  lastAssistantAt: 0,
  currentModel: null,
  tokenTurns: [],
  promptsAt: []
})

async function scanFacts(file: TranscriptFile): Promise<SessionFacts> {
  const stale = fileCache.get(file.path)
  try {
    const facts = hydrateFacts(await scanner.scan(file))
    touchCache(file.path, { mtimeMs: file.mtimeMs, size: file.size, facts })
    return facts
  } catch (err) {
    console.warn('[context-stats] transcript scan failed:', file.path, err)
    fileCache.delete(file.path)
    return stale?.facts ?? emptyFacts()
  }
}

const parseInFlight = new Map<string, Promise<SessionFacts>>()

function parseFacts(file: TranscriptFile): Promise<SessionFacts> {
  const running = parseInFlight.get(file.path)
  if (running) return running
  const scan = scanFacts(file).finally(() => parseInFlight.delete(file.path))
  parseInFlight.set(file.path, scan)
  return scan
}

async function fileFacts(file: TranscriptFile): Promise<SessionFacts> {
  const hit = cachedFacts(file)
  if (hit) return hit
  await yieldToEventLoop()
  return parseFacts(file)
}

function withSidecarTurns(main: SessionFacts, sidecars: SessionFacts[]): SessionFacts {
  const tokenTurns = [...main.tokenTurns]
  const seen = new Set(tokenTurns.map((t) => t.messageId))
  for (const turn of sidecars.flatMap((f) => f.tokenTurns)) {
    if (turn.messageId !== undefined && seen.has(turn.messageId)) continue
    seen.add(turn.messageId)
    tokenTurns.push(turn)
  }
  return { ...main, tokenTurns }
}

export function prefetchFacts(sessions: readonly SessionTranscripts[]): void {
  for (const s of sessions) for (const file of [s.main, ...s.sidecars]) void fileFacts(file)
}

export async function sessionFacts(session: SessionTranscripts): Promise<SessionFacts> {
  const [main, sidecars] = await Promise.all([fileFacts(session.main), Promise.all(session.sidecars.map(fileFacts))])
  return sidecars.length === 0 ? main : withSidecarTurns(main, sidecars)
}
