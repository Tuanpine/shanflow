// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserEvent, BrowserOpenResult, BrowserPage } from '@shared/protocol'
import type { AgentPage, BrowserToolContext } from '../../ports'
import { raceSignal, withTimeout } from '../abort'
import { agentPage, loadUrl, withoutHash } from '../agent-page'
import type { LoadWatch } from '../cdp/page-memory'
import { browserError } from '../errors'
import type { GuestDriver, GuestNav, NavOutcome } from '../guest-driver'
import type { EnterDoc, PageOp } from './page-op'
import type { SiteGate } from './site-gate'

export interface OpenModel {
  find(pageId: string): BrowserPage | undefined
  pages(sessionId: string): BrowserPage[]
  open(sessionId: string): BrowserOpenResult
  emit(e: BrowserEvent): void
}

export interface PageOpenDeps {
  model: OpenModel
  guests: GuestDriver
  gate: SiteGate
  enter(ctx: BrowserToolContext, page: BrowserPage, signal: AbortSignal, doc: EnterDoc): Promise<PageOp>
  target(sessionId: string, pageId: string | undefined): BrowserPage
  letGo(pageId: string): void
}

export type OpenHow = { foreground: boolean; reuse: boolean }

const LOAD_MS = 30_000

export class PageOpener {
  public constructor(private readonly deps: PageOpenDeps) {}

  public async open(ctx: BrowserToolContext, url: string | undefined, how: OpenHow, signal: AbortSignal): Promise<AgentPage> {
    const href = url === undefined ? undefined : await this.deps.gate.admitLoad(ctx, url, signal)
    const same = how.reuse && href !== undefined ? this.samePage(ctx.sessionId, href) : undefined
    if (same) {
      if (how.foreground) this.reveal(same)
      return this.load(await this.deps.enter(ctx, same, signal, 'current'), 'reload')
    }
    const page = this.openNew(ctx.sessionId)
    if (how.foreground) this.reveal(page)
    if (href === undefined) return agentPage(page)
    return this.load(await this.deps.enter(ctx, page, signal, 'current'), { url: href })
  }

  public async navigate(ctx: BrowserToolContext, pageId: string | undefined, to: string, signal: AbortSignal): Promise<AgentPage> {
    const page = this.deps.target(ctx.sessionId, pageId)
    if (to !== 'back' && to !== 'forward') {
      const url = await this.deps.gate.admitLoad(ctx, to, signal)
      return this.load(await this.deps.enter(ctx, page, signal, 'leaving'), { url })
    }
    const op = await this.deps.enter(ctx, page, signal, 'leaving')
    const entry = op.handle.historyUrl(to)
    if (entry !== undefined) await this.deps.gate.admitLoad(ctx, entry, op.signal)
    return this.load(op, to)
  }

  private async load(op: PageOp, to: GuestNav): Promise<AgentPage> {
    const watch: LoadWatch = { refused: undefined }
    op.memo.loading = watch
    const settled: NavOutcome = { ok: true }
    const outcome = await raceSignal(withTimeout(op.handle.navigate(to), LOAD_MS, () => settled), op.signal).finally(() => {
      if (op.memo.loading === watch) op.memo.loading = undefined
    })
    if (watch.refused !== undefined) throw browserError.needsAccess(watch.refused)
    const page = this.deps.model.find(op.page.id) ?? op.page
    const failure = outcome.ok ? undefined : outcome.reason
    if (failure !== undefined || page.shows.kind === 'unreachable') {
      throw browserError.unreachable(loadUrl(page, to), failure ?? op.memo.failure ?? 'no answer')
    }
    const seen = this.deps.gate.view(page, op.memo.own)
    if (seen.outside !== undefined) this.deps.letGo(page.id)
    return seen
  }

  private openNew(sessionId: string): BrowserPage {
    if (!this.deps.guests.available()) throw browserError.browserUnavailable()
    const opened = this.deps.model.open(sessionId)
    if (!('pageId' in opened)) throw opened.refused === 'limit' ? browserError.tooManyPages() : browserError.noTurn()
    return this.deps.target(sessionId, opened.pageId)
  }

  private reveal(page: BrowserPage): void {
    this.deps.model.emit({ type: 'browser.reveal', sessionId: page.sessionId, pageId: page.id })
  }

  private samePage(sessionId: string, href: string): BrowserPage | undefined {
    return this.deps.model.pages(sessionId).find((p) => p.url !== '' && withoutHash(p.url) === withoutHash(href))
  }
}
