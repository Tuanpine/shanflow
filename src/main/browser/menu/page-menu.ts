// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserDownload, BrowserEvent, BrowserFindResult, BrowserFindStep, BrowserHistoryEntry, BrowserPage } from '@shared/protocol'
import type { BrowserHistoryRows, BrowserPageMenu } from '../../ports'
import type { GuestDriver, GuestFindOptions, GuestHandle, GuestPage } from '../guest-driver'
import type { GuestEvent } from '../guest-events'
import { DownloadShelf } from './download-shelf'
import { PageHistory } from './page-history'

export interface PageMenuDeps {
  guests: GuestDriver
  pages: { find(pageId: string): BrowserPage | undefined; pageFacts(pageId: string): GuestPage | undefined }
  emit: (e: BrowserEvent) => void
  keeps: (projectPath: string) => boolean
  disk?: BrowserHistoryRows | undefined
}

const NONE: BrowserFindResult = { active: 0, matches: 0 }

const FIND: Record<BrowserFindStep, GuestFindOptions> = {
  new: { forward: true, findNext: true },
  next: { forward: true, findNext: false },
  prev: { forward: false, findNext: false }
}

export class PageMenu implements BrowserPageMenu {
  private readonly shelf: DownloadShelf
  private readonly past: PageHistory

  public constructor(private readonly deps: PageMenuDeps) {
    this.shelf = new DownloadShelf(deps.emit)
    this.past = new PageHistory({ disk: deps.disk, keeps: deps.keeps })
    deps.guests.serveDownloads(this.shelf)
  }

  public async find(pageId: string, text: string, step: BrowserFindStep): Promise<BrowserFindResult> {
    if (this.deps.pages.find(pageId)?.control === 'agent') return NONE
    const handle = await this.handle(pageId)
    if (!handle) return NONE
    if (text === '') {
      handle.stopFind()
      return NONE
    }
    return handle.find(text, FIND[step])
  }

  public async stopFind(pageId: string): Promise<void> {
    ;(await this.handle(pageId))?.stopFind()
  }

  public async print(pageId: string): Promise<void> {
    ;(await this.handle(pageId))?.print()
  }

  public history(pageId: string): BrowserHistoryEntry[] {
    const facts = this.deps.pages.pageFacts(pageId)
    return facts ? this.past.list(facts.projectPath) : []
  }

  public forgetHistory(pageId: string, url: string): void {
    const facts = this.deps.pages.pageFacts(pageId)
    if (facts) this.past.forget(facts.projectPath, url)
  }

  public cancelDownload(id: string): void {
    this.deps.guests.cancelDownload(id)
  }

  public showDownload(id: string): void {
    this.deps.guests.showDownload(id)
  }

  public observe(pageId: string, ev: GuestEvent): void {
    const facts = this.deps.pages.pageFacts(pageId)
    if (facts) this.past.observe(pageId, ev, facts.projectPath)
  }

  public clearHistory(projectPath: string): void {
    this.past.clear(projectPath)
  }

  public unkept(projectPath: string): void {
    this.past.unkept(projectPath)
  }

  public forgetPage(pageId: string): void {
    this.past.forgetPage(pageId)
  }

  public downloads(sessionId: string): BrowserDownload[] {
    return this.shelf.downloads(sessionId)
  }

  public forgetSession(sessionId: string): void {
    for (const id of this.shelf.arriving(sessionId)) this.deps.guests.cancelDownload(id)
    this.shelf.forget(sessionId)
  }

  private handle(pageId: string): Promise<GuestHandle | undefined> {
    return this.deps.guests.attached(pageId, 0)
  }
}
