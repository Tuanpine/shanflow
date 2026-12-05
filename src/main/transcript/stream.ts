// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { closeSync, fstatSync, openSync, readSync } from 'fs'
import type { TranscriptFrame } from '../history/transcript-frame'
import { parseFrameLine } from './read'

const SCAN_CHUNK_BYTES = 4 * 1024 * 1024
const ANCHOR_BYTES = 256

export interface ScanCursor {
  offset: number
  anchor: Uint8Array
}

export interface SavedCursor {
  offset: number
  anchor: string
}

export const saveCursor = (c: ScanCursor): SavedCursor => ({ offset: c.offset, anchor: Buffer.from(c.anchor).toString('base64') })

export const loadCursor = (c: SavedCursor): ScanCursor => ({ offset: c.offset, anchor: Buffer.from(c.anchor, 'base64') })

export type LineFilter = (line: Buffer) => boolean

type FrameSink = (frame: TranscriptFrame) => void

interface LineSink {
  onFrame: FrameSink
  keep: LineFilter | undefined
}

const realSetImmediate = globalThis.setImmediate

export const yieldToEventLoop = (): Promise<void> => new Promise((resolve) => realSetImmediate(resolve))

const SLICE_MS = 8

export async function runYielding<T>(steps: Generator<unknown, T>): Promise<T> {
  let since = performance.now()
  for (;;) {
    const r = steps.next()
    if (r.done) return r.value
    if (performance.now() - since < SLICE_MS) continue
    await yieldToEventLoop()
    since = performance.now()
  }
}

export function* collectSteps<T>(items: Iterable<T>): Generator<void, T[]> {
  const out: T[] = []
  for (const item of items) {
    out.push(item)
    yield
  }
  return out
}

function feedLines(text: Buffer, { onFrame, keep }: LineSink): void {
  let start = 0
  while (start < text.length) {
    const nl = text.indexOf(0x0a, start)
    const end = nl < 0 ? text.length : nl
    const line = text.subarray(start, end)
    start = end + 1
    if (line.length === 0 || (keep && !keep(line))) continue
    const frame = parseFrameLine(line.toString('utf8'))
    if (frame) onFrame(frame)
  }
}

async function runScan(fd: number, size: number, from: number, sink: LineSink): Promise<ScanCursor> {
  const chunk = Buffer.allocUnsafe(Math.min(SCAN_CHUNK_BYTES, Math.max(size - from, 1)))
  const carry: Buffer[] = []
  let carryBytes = 0
  let pos = from
  let consumed = from
  let anchor = Buffer.alloc(0)
  while (pos < size) {
    const n = readSync(fd, chunk, 0, Math.min(chunk.length, size - pos), pos)
    if (n <= 0) break
    pos += n
    const part = chunk.subarray(0, n)
    const nl = part.lastIndexOf(0x0a)
    if (nl < 0) {
      carry.push(Buffer.from(part))
      carryBytes += n
    } else {
      const head = part.subarray(0, nl + 1)
      const complete: Buffer = carry.length ? Buffer.concat([...carry, head]) : head
      feedLines(complete, sink)
      carry.length = 0
      carryBytes = n - (nl + 1)
      if (carryBytes > 0) carry.push(Buffer.from(part.subarray(nl + 1)))
      consumed = pos - carryBytes
      anchor = Buffer.from(complete.subarray(Math.max(0, complete.length - ANCHOR_BYTES)))
    }
    if (pos < size) await yieldToEventLoop()
  }
  return { offset: consumed, anchor }
}

export async function streamTranscriptFrames(file: string, onFrame: FrameSink, keep?: LineFilter): Promise<ScanCursor> {
  const fd = openSync(file, 'r')
  try {
    return await runScan(fd, fstatSync(fd).size, 0, { onFrame, keep })
  } finally {
    closeSync(fd)
  }
}

function anchorHolds(fd: number, size: number, cursor: ScanCursor): boolean {
  if (size < cursor.offset) return false
  const a = cursor.anchor
  if (a.length === 0) return true
  const check = Buffer.allocUnsafe(a.length)
  const n = readSync(fd, check, 0, a.length, cursor.offset - a.length)
  return n === a.length && check.equals(a)
}

const keepAnchor = (next: ScanCursor, prev: ScanCursor): ScanCursor => (next.anchor.length > 0 ? next : { offset: next.offset, anchor: prev.anchor })

export async function resumeTranscriptFrames(
  file: string,
  cursor: ScanCursor,
  onFrame: FrameSink,
  keep?: LineFilter
): Promise<ScanCursor | null> {
  const fd = openSync(file, 'r')
  try {
    const size = fstatSync(fd).size
    if (!anchorHolds(fd, size, cursor)) return null
    return keepAnchor(await runScan(fd, size, cursor.offset, { onFrame, keep }), cursor)
  } finally {
    closeSync(fd)
  }
}

export function resumeTranscriptFramesSync(file: string, cursor: ScanCursor, onFrame: FrameSink): ScanCursor | null {
  const fd = openSync(file, 'r')
  try {
    const size = fstatSync(fd).size
    if (!anchorHolds(fd, size, cursor)) return null
    if (size === cursor.offset) return cursor
    const buf = Buffer.allocUnsafe(size - cursor.offset)
    const n = readSync(fd, buf, 0, buf.length, cursor.offset)
    const nl = buf.subarray(0, n).lastIndexOf(0x0a)
    if (nl < 0) return cursor
    const complete = buf.subarray(0, nl + 1)
    feedLines(complete, { onFrame, keep: undefined })
    const anchor = Buffer.from(complete.subarray(Math.max(0, complete.length - ANCHOR_BYTES)))
    return keepAnchor({ offset: cursor.offset + nl + 1, anchor }, cursor)
  } finally {
    closeSync(fd)
  }
}
