// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { statSync } from 'fs'
import { join } from 'path'
import { homedir } from 'os'
import { asSessionId, type HistoryItem, type HistoryPage, type SearchHit, type SearchPassage } from '@shared/protocol'
import { MAX_READ_BYTES, encodeProjectDir } from '../transcript'
import { resumeTranscriptFrames, yieldToEventLoop } from '../transcript/stream'
import { readReplayWindow } from '../history/history'
import { loadRewindRoots } from '../transcript/rewind-sidecar'

const SNIPPET_RADIUS = 60
const DEFAULT_LIMIT = 20
const MAX_PASSAGES_PER_HIT = 20

let latestQuery = ''

export type ScanItems = readonly (HistoryItem | undefined)[]

export interface SearchableSession {
  sessionId: string
  projectPath: string
  agentSessionId: string
  lastActiveAt: number
  read?: (query: string) => Promise<ScanItems | null>
}

function snippetAround(text: string, index: number, queryLen: number): string {
  const from = Math.max(0, index - SNIPPET_RADIUS)
  const to = Math.min(text.length, index + queryLen + SNIPPET_RADIUS)
  const clipped = text.slice(from, to).replace(/\s+/g, ' ').trim()
  return `${from > 0 ? '…' : ''}${clipped}${to < text.length ? '…' : ''}`
}

export function defaultTranscriptRoot(): string {
  return join(homedir(), '.claude', 'projects')
}

export function scanItems(items: ScanItems, query: string, sessionId: string): SearchHit | null {
  const needle = query.toLowerCase()
  let matches = 0
  const passages: SearchPassage[] = []
  items.forEach((item, anchor) => {
    if (item?.kind !== 'user' && item?.kind !== 'assistant') return
    const at = item.text.toLowerCase().indexOf(needle)
    if (at < 0) return
    matches++
    if (passages.length < MAX_PASSAGES_PER_HIT)
      passages.push({
        who: item.kind === 'user' ? 'you' : 'agent',
        snippet: snippetAround(item.text, at, query.length),
        anchor
      })
  })
  return matches ? { sessionId: asSessionId(sessionId), passages, matches } : null
}

export async function mayMention(path: string, query: string): Promise<boolean> {
  const needle = JSON.stringify(query.toLowerCase()).slice(1, -1)
  let found = false
  const keep = (line: Buffer): boolean => {
    found ||= line.toString('utf8').toLowerCase().includes(needle)
    return false
  }
  const from = Math.max(0, statSync(path).size - MAX_READ_BYTES)
  await resumeTranscriptFrames(path, { offset: from, anchor: new Uint8Array() }, () => undefined, keep)
  return found
}

export const readClaudePage = (path: string, agentSessionId: string): Promise<HistoryPage> =>
  readReplayWindow(path, { deadRoots: loadRewindRoots(agentSessionId) })

async function readTranscriptItems(s: SearchableSession, query: string, root: string): Promise<HistoryItem[] | null> {
  const path = join(root, encodeProjectDir(s.projectPath), `${s.agentSessionId}.jsonl`)
  try {
    if (!(await mayMention(path, query))) return null
    return (await readClaudePage(path, s.agentSessionId)).items
  } catch {
    return null
  }
}

async function scanTranscript(s: SearchableSession, query: string, root: string): Promise<SearchHit | null> {
  const items = s.read ? await s.read(query) : await readTranscriptItems(s, query, root)
  return items ? scanItems(items, query, s.sessionId) : null
}

export async function searchTranscripts(
  sessions: SearchableSession[],
  query: string,
  limit = DEFAULT_LIMIT,
  root = defaultTranscriptRoot()
): Promise<SearchHit[]> {
  const q = query.trim()
  if (!q) return []
  const ordered = [...sessions].sort((a, b) => b.lastActiveAt - a.lastActiveAt)
  const hits: SearchHit[] = []
  latestQuery = q
  for (const s of ordered) {
    const hit = await scanTranscript(s, q, root)
    if (hit) hits.push(hit)
    if (hits.length >= limit) break
    await yieldToEventLoop()
    if (latestQuery !== q) break
  }
  return hits
}
