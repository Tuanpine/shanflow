// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { closeSync, fstatSync, openSync, readFileSync, readSync } from 'fs'
import type { TranscriptFrame } from '../history/transcript-frame'

export const MAX_READ_BYTES = 8 * 1024 * 1024

export interface TrailingRead {
  raw: string
  truncatedBytes: number
}

export function readTrailing(file: string, maxBytes: number): TrailingRead {
  const fd = openSync(file, 'r')
  try {
    const size = fstatSync(fd).size
    if (!Number.isFinite(maxBytes) || size <= maxBytes) {
      return { raw: readFileSync(file, 'utf8'), truncatedBytes: 0 }
    }
    const buf = Buffer.allocUnsafe(maxBytes)
    readSync(fd, buf, 0, maxBytes, size - maxBytes)
    const text = buf.toString('utf8')
    const nl = text.indexOf('\n')
    return { raw: nl >= 0 ? text.slice(nl + 1) : text, truncatedBytes: size - maxBytes }
  } finally {
    closeSync(fd)
  }
}

export function readTranscript(file: string): string {
  return readTrailing(file, MAX_READ_BYTES).raw
}

export function parseFrameLine(line: string): TranscriptFrame | undefined {
  try {
    const obj: unknown = JSON.parse(line)
    return typeof obj === 'object' && obj !== null ? (obj as TranscriptFrame) : undefined
  } catch {
    return undefined
  }
}

export function* transcriptFrames(raw: string): Generator<TranscriptFrame> {
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue
    const frame = parseFrameLine(line)
    if (frame) yield frame
  }
}

export function* framesContaining(lines: Iterable<string>, needle: string): Generator<TranscriptFrame> {
  for (const line of lines) {
    if (!line.includes(needle)) continue
    const frame = parseFrameLine(line)
    if (frame) yield frame
  }
}

export function dedupeTranscriptFrames(raw: string): TranscriptFrame[] {
  return dedupeFrames(transcriptFrames(raw))
}

export function dedupeFrames(frames: Iterable<TranscriptFrame>): TranscriptFrame[] {
  const seen = new Set<string>()
  const out: TranscriptFrame[] = []
  for (const obj of frames) {
    const uuid = typeof obj.uuid === 'string' ? obj.uuid : undefined
    if (uuid) {
      if (seen.has(uuid)) continue
      seen.add(uuid)
    }
    out.push(obj)
  }
  return out
}

const frameUuid = (f: TranscriptFrame): string | undefined => (typeof f.uuid === 'string' ? f.uuid : undefined)

function deadUuidSet(frames: TranscriptFrame[], deadRoots: string[]): Set<string> {
  const dead = new Set<string>()
  const roots = deadRoots.filter((r) => r)
  if (!roots.length) return dead
  const children = new Map<string, string[]>()
  for (const f of frames) {
    const parent = typeof f.parentUuid === 'string' ? f.parentUuid : undefined
    const uuid = frameUuid(f)
    if (parent && uuid) (children.get(parent) ?? children.set(parent, []).get(parent)!).push(uuid)
  }
  const queue = [...roots]
  while (queue.length) {
    const u = queue.pop()!
    if (dead.has(u)) continue
    dead.add(u)
    for (const c of children.get(u) ?? []) queue.push(c)
  }
  return dead
}

export function pruneDeadBranches(frames: TranscriptFrame[], deadRoots: string[]): TranscriptFrame[] {
  const dead = deadUuidSet(frames, deadRoots)
  if (!dead.size) return frames
  return frames.filter((f) => {
    const uuid = frameUuid(f)
    return !(uuid && dead.has(uuid))
  })
}

export function rewoundBranchRoots(frames: TranscriptFrame[], cutBeforeUuid: string): string[] {
  const cutIdx = frames.findIndex((f) => frameUuid(f) === cutBeforeUuid)
  if (cutIdx < 0) return []
  const tail = frames.slice(cutIdx)
  const tailUuids = new Set<string>()
  for (const f of tail) {
    const u = frameUuid(f)
    if (u) tailUuids.add(u)
  }
  const roots: string[] = []
  for (const f of tail) {
    const u = frameUuid(f)
    if (!u) continue
    const parent = typeof f.parentUuid === 'string' ? f.parentUuid : undefined
    if (!parent || !tailUuids.has(parent)) roots.push(u)
  }
  return roots
}

const CHAINED = new Set(['user', 'assistant', 'attachment', 'system', 'progress'])

const lastMainFrame = (frames: TranscriptFrame[]): TranscriptFrame | undefined => {
  for (let i = frames.length - 1; i >= 0; i--) {
    const f = frames[i]
    if (!f || f.isSidechain === true || !CHAINED.has(f.type ?? '')) continue
    if (frameUuid(f)) return f
  }
  return undefined
}

const lastMainUuid = (frames: TranscriptFrame[]): string | undefined => {
  const f = lastMainFrame(frames)
  return f ? frameUuid(f) : undefined
}

const resumableChainUuids = (frames: TranscriptFrame[]): string[] => {
  const byUuid = new Map<string, TranscriptFrame>()
  for (const f of frames) {
    const u = frameUuid(f)
    if (u && !byUuid.has(u)) byUuid.set(u, f)
  }
  const chain: string[] = []
  const seen = new Set<string>()
  let cur = lastMainFrame(frames)
  while (cur) {
    const uuid = frameUuid(cur)
    if (!uuid || seen.has(uuid)) break
    seen.add(uuid)
    chain.push(uuid)
    const parent = typeof cur.parentUuid === 'string' ? cur.parentUuid : undefined
    cur = parent ? byUuid.get(parent) : undefined
  }
  return chain
}

export function resumeLeafAfterRewind(raw: string, deadRoots: string[]): string | undefined {
  if (!deadRoots.length) return undefined
  return resumeLeafFromFrames(dedupeTranscriptFrames(raw), deadRoots)
}

export function resumeLeafFromFrames(deduped: TranscriptFrame[], deadRoots: string[]): string | undefined {
  if (!deadRoots.length) return undefined
  const physicalLeaf = lastMainUuid(deduped)
  const dead = deadUuidSet(deduped, deadRoots)
  const liveLeaf = resumableChainUuids(deduped).find((u) => !dead.has(u))
  return liveLeaf && physicalLeaf && liveLeaf !== physicalLeaf ? liveLeaf : undefined
}
