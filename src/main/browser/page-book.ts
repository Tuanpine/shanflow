// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_PAGE_LIMIT, type BrowserPage } from '@shared/protocol'

export type PageStart = Pick<BrowserPage, 'url' | 'shows'>
export type PagePatch = Partial<Omit<BrowserPage, 'id' | 'sessionId'>>

export class PageBook {
  private readonly bySession = new Map<string, BrowserPage[]>()
  private readonly fronts = new Map<string, string>()
  private lastId = 0

  public all(): BrowserPage[] {
    return [...this.bySession.values()].flat()
  }

  public pages(sessionId: string): BrowserPage[] {
    return this.bySession.get(sessionId) ?? []
  }

  public find(pageId: string): BrowserPage | undefined {
    return this.all().find((p) => p.id === pageId)
  }

  public front(sessionId: string): string | null {
    return this.fronts.get(sessionId) ?? null
  }

  public open(sessionId: string, start: PageStart): BrowserPage | undefined {
    const pages = this.pages(sessionId)
    if (pages.length >= BROWSER_PAGE_LIMIT) return undefined
    const page: BrowserPage = {
      id: `p${++this.lastId}`,
      sessionId,
      title: '',
      loading: false,
      canGoBack: false,
      canGoForward: false,
      control: 'none',
      viewport: null,
      jar: 0,
      zoom: 1,
      ...start
    }
    this.bySession.set(sessionId, [...pages, page])
    this.fronts.set(sessionId, page.id)
    return page
  }

  public patch(page: BrowserPage, patch: PagePatch): void {
    const pages = this.pages(page.sessionId).map((p) => (p.id === page.id ? { ...p, ...patch } : p))
    this.bySession.set(page.sessionId, pages)
  }

  public setFront(page: BrowserPage): void {
    this.fronts.set(page.sessionId, page.id)
  }

  public close(page: BrowserPage): void {
    const rest = this.pages(page.sessionId).filter((p) => p.id !== page.id)
    if (rest.length > 0) this.bySession.set(page.sessionId, rest)
    else this.bySession.delete(page.sessionId)
    if (this.front(page.sessionId) !== page.id) return
    const last = rest[rest.length - 1]
    if (last) this.fronts.set(page.sessionId, last.id)
    else this.fronts.delete(page.sessionId)
  }

  public forgetSession(sessionId: string): void {
    this.bySession.delete(sessionId)
    this.fronts.delete(sessionId)
  }
}
