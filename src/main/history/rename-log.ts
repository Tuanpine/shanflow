// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { closeSync, openSync, readSync, statSync } from 'fs'

export type ReadSpan = (file: string, start: number, end: number) => Buffer

interface LogState {
  file: string
  mtimeMs: number
  size: number
  offset: number
  committed: Map<string, string>
  map: Map<string, string>
}

const readSpanSync: ReadSpan = (file, start, end) => {
  const fd = openSync(file, 'r')
  try {
    const buf = Buffer.allocUnsafe(end - start)
    return buf.subarray(0, readSync(fd, buf, 0, end - start, start))
  } finally {
    closeSync(fd)
  }
}

function applyRenames(map: Map<string, string>, text: string): void {
  for (const line of text.split('\n')) {
    if (!line.includes('/rename')) continue
    let obj: { display?: unknown; sessionId?: unknown }
    try {
      obj = JSON.parse(line)
    } catch {
      continue
    }
    const display = typeof obj?.display === 'string' ? obj.display.trim() : ''
    const sessionId = typeof obj?.sessionId === 'string' ? obj.sessionId : ''
    if (!sessionId || !display.startsWith('/rename')) continue
    const name = display.slice('/rename'.length).trim().replace(/^["']|["']$/g, '')
    if (name) map.set(sessionId, name)
  }
}

export class RenameLog {
  private state: LogState | undefined

  public constructor(private readonly readSpan: ReadSpan = readSpanSync) {}

  public renames(file: string): Map<string, string> {
    let stat
    try {
      stat = statSync(file)
    } catch {
      return new Map()
    }
    const prev = this.state?.file === file ? this.state : undefined
    if (prev && prev.mtimeMs === stat.mtimeMs && prev.size === stat.size) return prev.map
    const base = prev && stat.size > prev.size ? prev : undefined
    const start = base?.offset ?? 0
    let bytes: Buffer
    try {
      bytes = this.readSpan(file, start, stat.size)
    } catch {
      return new Map()
    }
    const end = bytes.lastIndexOf(0x0a) + 1
    const committed = new Map(base?.committed)
    applyRenames(committed, bytes.subarray(0, end).toString('utf8'))
    const map = end < bytes.length ? new Map(committed) : committed
    if (map !== committed) applyRenames(map, bytes.subarray(end).toString('utf8'))
    this.state = { file, mtimeMs: stat.mtimeMs, size: start + bytes.length, offset: start + end, committed, map }
    return map
  }
}
