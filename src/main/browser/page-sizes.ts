// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_VIEWPORTS, type BrowserViewport, type BrowserViewportPreset } from '@shared/protocol'
import type { PageBook } from './page-book'

export class PageSizes {
  private readonly sizeBefore = new Map<string, BrowserViewport | null>()

  public constructor(
    private readonly book: Pick<PageBook, 'find' | 'pages' | 'patch'>,
    private readonly publish: (sessionId: string) => void
  ) {}

  public user(pageId: string, preset: BrowserViewportPreset | null): void {
    const page = this.book.find(pageId)
    if (!page || page.control === 'agent') return
    this.sizeBefore.delete(pageId)
    this.set(pageId, preset === null ? null : { ...BROWSER_VIEWPORTS[preset], preset })
  }

  public agent(pageId: string, viewport: BrowserViewport | null): void {
    const page = this.book.find(pageId)
    if (!page) return
    if (!this.sizeBefore.has(pageId)) this.sizeBefore.set(pageId, page.viewport)
    this.set(pageId, viewport)
  }

  public restore(sessionId: string): void {
    const sized = this.book.pages(sessionId).filter((p) => this.sizeBefore.has(p.id))
    for (const page of sized) {
      this.book.patch(page, { viewport: this.sizeBefore.get(page.id) ?? null })
      this.sizeBefore.delete(page.id)
    }
    if (sized.length > 0) this.publish(sessionId)
  }

  public forget(pageId: string): void {
    this.sizeBefore.delete(pageId)
  }

  private set(pageId: string, viewport: BrowserViewport | null): void {
    const page = this.book.find(pageId)
    if (!page) return
    this.book.patch(page, { viewport })
    this.publish(page.sessionId)
  }
}
