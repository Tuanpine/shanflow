// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserDownload, BrowserEvent } from '@shared/protocol'
import type { DownloadSink, GuestDownload } from '../guest-driver'

export class DownloadShelf implements DownloadSink {
  private readonly bySession = new Map<string, GuestDownload[]>()

  public constructor(private readonly emit: (e: BrowserEvent) => void) {}

  public started(download: GuestDownload): void {
    this.set(download.sessionId, [download, ...this.list(download.sessionId)])
  }

  public changed(download: GuestDownload): void {
    const rows = this.list(download.sessionId)
    if (!rows.some((d) => d.id === download.id)) return
    this.set(download.sessionId, rows.map((d) => (d.id === download.id ? download : d)))
  }

  public removed(id: string): void {
    for (const [sessionId, rows] of this.bySession) {
      if (rows.some((d) => d.id === id)) this.set(sessionId, rows.filter((d) => d.id !== id))
    }
  }

  public arriving(sessionId: string): string[] {
    return this.list(sessionId).filter((d) => d.state === 'progress').map((d) => d.id)
  }

  public downloads(sessionId: string): BrowserDownload[] {
    return this.list(sessionId).map(({ sessionId: _s, ...d }): BrowserDownload => d)
  }

  public forget(sessionId: string): void {
    this.bySession.delete(sessionId)
  }

  private list(sessionId: string): GuestDownload[] {
    return this.bySession.get(sessionId) ?? []
  }

  private set(sessionId: string, rows: GuestDownload[]): void {
    this.bySession.set(sessionId, rows)
    this.emit({ type: 'browser.downloads', sessionId, downloads: this.downloads(sessionId) })
  }
}
