// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem, HistoryPage } from '@shared/protocol'
import type { ScanItems as Items, SearchableSession } from './search'

const MAX_SESSIONS = 32
const NEGATIVE_MS = 30_000

export type CachedSession = Pick<SearchableSession, 'sessionId' | 'agentSessionId' | 'lastActiveAt'>
type Entry = { key: string; activeAt: number; items: Items }

function textOnly(items: readonly HistoryItem[]): Items {
  const kept = new Array<HistoryItem | undefined>(items.length)
  items.forEach((it, i) => {
    if (it.kind === 'user') kept[i] = { kind: 'user', text: it.text }
    else if (it.kind === 'assistant') kept[i] = { kind: 'assistant', text: it.text }
  })
  return kept
}

export class SearchTextCache {
  private readonly texts = new Map<string, Entry>()
  private readonly failed = new Map<string, { key: string; until: number }>()
  private readonly reading = new Map<string, { key: string; done: Promise<Items | null> }>()

  public constructor(
    private readonly read: (sessionId: string) => Promise<HistoryPage>,
    private readonly now: () => number = Date.now
  ) {}

  public items(s: CachedSession): Promise<Items | null> {
    const id = s.agentSessionId
    const key = `${id}@${s.lastActiveAt}`
    const text = this.texts.get(id)
    if (text?.key === key) return Promise.resolve(this.remember(id, text))
    const miss = this.failed.get(id)
    if (miss?.key === key && miss.until > this.now()) return Promise.resolve(null)
    const open = this.reading.get(id)
    if (open) return open.key === key ? open.done : open.done.then(() => this.items(s))
    return this.load(s, key)
  }

  private load(s: CachedSession, key: string): Promise<Items | null> {
    const id = s.agentSessionId
    const done = this.read(s.sessionId)
      .then(
        (page) => this.remember(id, { key, activeAt: s.lastActiveAt, items: textOnly(page.items) }),
        () => this.fail(id, key)
      )
      .finally(() => this.reading.delete(id))
    this.reading.set(id, { key, done })
    return done
  }

  private fail(id: string, key: string): null {
    this.failed.set(id, { key, until: this.now() + NEGATIVE_MS })
    return null
  }

  private remember(id: string, entry: Entry): Items {
    this.failed.delete(id)
    this.texts.delete(id)
    this.texts.set(id, entry)
    if (this.texts.size > MAX_SESSIONS) this.texts.delete(this.stalest())
    return entry.items
  }

  private stalest(): string {
    let stalest: [string, Entry] | undefined
    for (const kept of this.texts) if (!stalest || kept[1].activeAt < stalest[1].activeAt) stalest = kept
    return stalest![0]
  }
}
