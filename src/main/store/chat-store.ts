// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'path'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'fs'
import { atomicWriteSync } from '../platform/atomic-write'

export interface ParsedMessage {
  from: string
  fromTitle: string
  at: string
  text: string
  title?: string
}

export interface MessageRecord {
  from: string
  fromTitle: string
  to: string
  at: string
  text: string
  title?: string
}

const toParsed = (r: MessageRecord): ParsedMessage => ({
  from: r.from,
  fromTitle: r.fromTitle,
  at: r.at,
  text: r.text,
  ...(r.title ? { title: r.title } : {})
})

export class ChatStore {
  public constructor(private readonly root: string) {}

  public appendMessage(fromId: string, toId: string, entry: { fromTitle: string; text: string; title?: string }): void {
    const dir = this.pairDir(fromId, toId)
    mkdirSync(dir, { recursive: true })
    let ts = Date.now()
    while (existsSync(join(dir, `${ts}.json`))) ts += 1
    const record: MessageRecord = {
      from: fromId,
      fromTitle: entry.fromTitle,
      to: toId,
      at: new Date(ts).toISOString(),
      text: entry.text.trim(),
      ...(entry.title ? { title: entry.title } : {})
    }
    atomicWriteSync(join(dir, `${ts}.json`), JSON.stringify(record, null, 2))
  }

  public readMessages(a: string, b: string): ParsedMessage[] {
    const dir = this.pairDir(a, b)
    return this.messageFiles(dir)
      .sort((x, y) => parseInt(x, 10) - parseInt(y, 10))
      .map((f) => readRecord(join(dir, f)))
      .filter((m): m is ParsedMessage => m !== null)
  }

  public readLatestMessage(a: string, b: string): ParsedMessage | null {
    const dir = this.pairDir(a, b)
    const newestFirst = this.messageFiles(dir).sort((x, y) => parseInt(y, 10) - parseInt(x, 10))
    for (const f of newestFirst) {
      const message = readRecord(join(dir, f))
      if (message) return message
    }
    return null
  }

  public listPeers(sessionId: string): string[] {
    const peers: string[] = []
    for (const ids of this.pairs()) {
      if (!ids.includes(sessionId)) continue
      const peer = ids[0] === sessionId ? ids[1] : ids[0]
      if (peer && peer !== sessionId) peers.push(peer)
    }
    return peers
  }

  public deleteConversations(sessionId: string): void {
    for (const ids of this.pairs()) {
      if (ids.includes(sessionId)) rmSync(join(this.root, ids.join('__')), { recursive: true, force: true })
    }
  }

  private pairDir(a: string, b: string): string {
    return join(this.root, [a, b].sort().join('__'))
  }

  private pairs(): string[][] {
    let entries: string[]
    try {
      entries = readdirSync(this.root)
    } catch {
      return []
    }
    return entries.map((name) => name.split('__')).filter((ids) => ids.length === 2)
  }

  private messageFiles(dir: string): string[] {
    try {
      return readdirSync(dir).filter((f) => f.endsWith('.json'))
    } catch {
      return []
    }
  }
}

function readRecord(path: string): ParsedMessage | null {
  try {
    return toParsed(JSON.parse(readFileSync(path, 'utf8')) as MessageRecord)
  } catch {
    return null
  }
}
