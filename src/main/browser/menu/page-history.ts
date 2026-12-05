// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserHistoryEntry } from '@shared/protocol'
import type { BrowserHistoryRows } from '../../ports'
import type { GuestEvent } from '../guest-events'
import { redactUrl } from '@shared/redact-url'

export const HISTORY_CAP = 300

export interface PageHistoryDeps {
  disk?: BrowserHistoryRows | undefined
  keeps: (projectPath: string) => boolean
  now?: () => number
}

export class PageHistory {
  private readonly rows = new Map<string, BrowserHistoryEntry[]>()
  private readonly newest = new Map<string, BrowserHistoryEntry>()
  private readonly now: () => number

  public constructor(private readonly deps: PageHistoryDeps) {
    this.now = deps.now ?? Date.now
  }

  public observe(pageId: string, ev: GuestEvent, projectPath: string): void {
    if (ev.kind === 'title') return this.retitle(pageId, ev.title, projectPath)
    if (ev.kind !== 'navigated' && ev.kind !== 'synced') return
    if (ev.url === '' || ev.url === 'about:blank') return
    const url = redactUrl(ev.url)
    if (this.newest.get(pageId)?.url === url) return
    const row = { url, title: ev.kind === 'synced' ? ev.title : '', at: this.now() }
    this.newest.set(pageId, row)
    this.write(projectPath, [row, ...this.list(projectPath)].slice(0, HISTORY_CAP))
  }

  public list(projectPath: string): BrowserHistoryEntry[] {
    let rows = this.rows.get(projectPath)
    if (!rows) {
      rows = this.deps.keeps(projectPath) ? (this.deps.disk?.load(projectPath) ?? []) : []
      this.rows.set(projectPath, rows)
    }
    return rows
  }

  public clear(projectPath: string): void {
    this.rows.set(projectPath, [])
    this.deps.disk?.drop(projectPath)
  }

  public forget(projectPath: string, url: string): void {
    this.write(projectPath, this.list(projectPath).filter((r) => r.url !== url))
  }

  public unkept(projectPath: string): void {
    this.deps.disk?.drop(projectPath)
  }

  public forgetPage(pageId: string): void {
    this.newest.delete(pageId)
  }

  private retitle(pageId: string, title: string, projectPath: string): void {
    const row = this.newest.get(pageId)
    if (!row || row.title === title) return
    row.title = title
    this.write(projectPath, this.list(projectPath))
  }

  private write(projectPath: string, rows: BrowserHistoryEntry[]): void {
    this.rows.set(projectPath, rows)
    if (this.deps.keeps(projectPath)) this.deps.disk?.save(projectPath, rows)
  }
}
