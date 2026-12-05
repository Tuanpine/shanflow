// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync } from 'node:fs'
import { basename } from 'node:path'
import { app, shell, type DownloadItem, type Event, type WebContents } from 'electron'
import type { DownloadSink, GuestDownload } from '../guest-driver'
import { uniqueDownloadPath } from '../menu/download-name'
import { markDownloaded } from '../menu/quarantine'

export type DownloadOwner = (guest: WebContents) => { pageId: string; sessionId: string } | undefined

interface Arriving {
  row: GuestDownload
  item: DownloadItem
  sentAt: number
}

const PROGRESS_MS = 250

export class ElectronDownloads {
  private sink: DownloadSink | null = null
  private readonly arriving = new Map<string, Arriving>()
  private readonly paths = new Map<string, string>()
  private readonly automatic = new Set<string>()
  private seq = 0

  public constructor(private readonly owner: DownloadOwner) {}

  public serve(sink: DownloadSink): void {
    this.sink = sink
  }

  public navigated(pageId: string): void {
    this.automatic.delete(pageId)
  }

  public start(e: Event, item: DownloadItem, wc: WebContents | undefined): void {
    const at = wc && this.owner(wc)
    if (!wc || !at || !this.admits(at.pageId, item)) return e.preventDefault()
    const path = uniqueDownloadPath(app.getPath('downloads'), item.getFilename(), (p) => existsSync(p) || this.reserved(p))
    item.setSavePath(path)
    const id = `d${++this.seq}`
    const row: GuestDownload = { id, ...at, name: basename(path), path, site: hostOf(wc.getURL()), received: 0, total: item.getTotalBytes(), state: 'progress', at: Date.now() }
    this.arriving.set(id, { row, item, sentAt: 0 })
    this.paths.set(id, path)
    this.sink?.started(row)
    item.on('updated', () => this.progress(id))
    item.once('done', (_e, state) => void this.done(id, state))
  }

  public cancel(id: string): void {
    this.arriving.get(id)?.item.cancel()
  }

  public show(id: string): void {
    const path = this.paths.get(id)
    if (path) shell.showItemInFolder(path)
  }

  private admits(pageId: string, item: DownloadItem): boolean {
    if (item.hasUserGesture()) return true
    if (this.automatic.has(pageId)) return false
    this.automatic.add(pageId)
    return true
  }

  private reserved(path: string): boolean {
    return [...this.arriving.values()].some((a) => a.row.path === path)
  }

  private progress(id: string): void {
    const a = this.arriving.get(id)
    const now = Date.now()
    if (!a || now - a.sentAt < PROGRESS_MS) return
    a.sentAt = now
    a.row = { ...a.row, received: a.item.getReceivedBytes(), total: a.item.getTotalBytes() }
    this.sink?.changed(a.row)
  }

  private async done(id: string, state: 'completed' | 'cancelled' | 'interrupted'): Promise<void> {
    const a = this.arriving.get(id)
    if (!a) return
    this.arriving.delete(id)
    if (state === 'cancelled') {
      this.paths.delete(id)
      return this.sink?.removed(id)
    }
    const received = a.item.getReceivedBytes()
    if (state === 'completed') await markDownloaded(a.row.path, a.item.getURL()).catch(() => undefined)
    const ended = state === 'completed' ? { state: 'done' as const, total: received } : { state: 'failed' as const }
    this.sink?.changed({ ...a.row, received, ...ended })
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return ''
  }
}
