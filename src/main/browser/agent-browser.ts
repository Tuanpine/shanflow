// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage, BrowserViewport } from '@shared/protocol'
import type {
  ActResult,
  AgentPage,
  AgentPageSet,
  BrowserAgent,
  BrowserToolContext,
  BrowserTurn,
  ComputerAction,
  ConsoleQuery,
  ReadOptions,
  RequestQuery
} from '../ports'
import { raceSignal } from './abort'
import { agentPage } from './agent-page'
import { currentViewport } from './cdp/capture'
import { centreOf } from './cdp/frames'
import { InputDriver } from './cdp/input-driver'
import { CdpLease, boundCdp } from './cdp/lease'
import { PageMemory } from './cdp/page-memory'
import { uploadFiles } from './cdp/file-upload'
import { fillField, findInPage, pageText, readPage, worldOf } from './cdp/page-reader'
import { runScript } from './cdp/script'
import { AgentControl } from './control/agent-control'
import type { AgentModel } from './control/agent-model'
import { act } from './control/computer'
import { CursorChoreographer } from './control/cursor'
import { readConsole, readRequests } from './control/devtools-reads'
import type { EnterDoc, PageOp } from './control/page-op'
import { PageOpener, type OpenHow } from './control/page-open'
import { ScriptGate } from './control/script-gate'
import { SiteGate } from './control/site-gate'
import { BrowserTurns } from './control/turns'
import { resizePage } from './control/viewport'
import { browserError, browserNote } from './errors'
import type { GuestDriver, GuestHandle } from './guest-driver'
import type { GuestEvent } from './guest-events'
import type { SiteAccess } from './site-access'

export interface AgentBrowserDeps {
  model: AgentModel
  guests: GuestDriver
  platform: NodeJS.Platform
  access: SiteAccess
}

type FieldValue = string | boolean | number

const ATTACH_MS = 10_000
const ERR_ABORTED = -3

export class AgentBrowser implements BrowserAgent {
  private readonly turns = new BrowserTurns()
  private readonly memory = new PageMemory()
  private readonly lease = new CdpLease((pageId, type, message) => this.dialogDismissed(pageId, type, message))
  private readonly cursor: CursorChoreographer
  public readonly control: AgentControl
  private readonly gate: SiteGate
  private readonly scripts: ScriptGate
  private readonly opener: PageOpener

  public constructor(private readonly deps: AgentBrowserDeps) {
    this.cursor = new CursorChoreographer((e) => deps.model.emit(e))
    this.control = new AgentControl(deps.model)
    const rules = { access: deps.access, verdict: (sessionId: string, url: string) => deps.model.verdict(sessionId, url) }
    this.gate = new SiteGate(rules)
    this.scripts = new ScriptGate(rules)
    this.opener = new PageOpener({
      model: deps.model,
      guests: deps.guests,
      gate: this.gate,
      enter: (ctx, page, signal, doc) => this.enter(ctx, page, signal, doc),
      target: (sessionId, pageId) => this.target(sessionId, pageId),
      letGo: (pageId) => this.letGo(pageId, browserError.stopped())
    })
  }

  public pages(sessionId: string): AgentPageSet {
    const front = this.deps.model.front(sessionId)
    const pages = this.deps.model.pages(sessionId)
    const current = pages.find((p) => p.id === front)
    const view = (page: BrowserPage): AgentPage => this.gate.view(page, this.memory.owns(page.id))
    return { current: current ? view(current) : null, others: pages.filter((p) => p !== current).map(view) }
  }

  public open(ctx: BrowserToolContext, url: string | undefined, how: OpenHow): Promise<AgentPage> {
    return this.turns.run(ctx.sessionId, ctx.signal, (signal) => this.opener.open(ctx, url, how, signal))
  }

  public select(ctx: BrowserToolContext, pageId: string): AgentPage {
    const page = this.target(ctx.sessionId, pageId)
    this.deps.model.setFront(page)
    return agentPage(page)
  }

  public close(ctx: BrowserToolContext, pageId: string): void {
    const page = this.target(ctx.sessionId, pageId)
    if (this.control.yielded(page)) throw browserError.userTookControl(page.id)
    this.deps.model.close(page.id)
  }

  public navigate(ctx: BrowserToolContext, pageId: string | undefined, to: string): Promise<AgentPage> {
    return this.turns.run(ctx.sessionId, ctx.signal, (signal) => this.opener.navigate(ctx, pageId, to, signal))
  }

  public read(ctx: BrowserToolContext, pageId: string | undefined, opts: ReadOptions): Promise<string> {
    return this.onPage(ctx, pageId, (op) => readPage(op.cdp, op.memo.refs, opts, op.page.url))
  }

  public find(ctx: BrowserToolContext, pageId: string | undefined, query: string): Promise<string> {
    return this.onPage(ctx, pageId, (op) => findInPage(op.cdp, op.memo.refs, query, op.page.url))
  }

  public text(ctx: BrowserToolContext, pageId: string | undefined, maxChars: number): Promise<string> {
    return this.onPage(ctx, pageId, (op) => pageText(op.cdp, op.memo, maxChars, op.page.url))
  }

  public fill(ctx: BrowserToolContext, pageId: string | undefined, ref: string, value: FieldValue): Promise<string> {
    return this.onPage(ctx, pageId, (op) => fillField(op.cdp, op.memo, ref, value))
  }

  public upload(ctx: BrowserToolContext, pageId: string | undefined, ref: string, paths: readonly string[]): Promise<string> {
    return this.onPage(ctx, pageId, (op) => uploadFiles(op, ref, paths))
  }

  public act(ctx: BrowserToolContext, pageId: string | undefined, action: ComputerAction): Promise<ActResult> {
    return this.onPage(ctx, pageId, (op) => act(op, action))
  }

  public console(ctx: BrowserToolContext, pageId: string | undefined, q: ConsoleQuery): Promise<string> {
    return this.onPage(ctx, pageId, (op) => readConsole(op, q))
  }

  public requests(ctx: BrowserToolContext, pageId: string | undefined, q: RequestQuery): Promise<string> {
    return this.onPage(ctx, pageId, (op) => readRequests(op, q, (url) => this.gate.usable(op.page.sessionId, url, true)))
  }

  public resize(ctx: BrowserToolContext, pageId: string | undefined, viewport: BrowserViewport | null): Promise<string> {
    return this.onPage(ctx, pageId, (op) => resizePage(op, viewport, (v) => this.deps.model.size(op.page.id, v)))
  }

  public script(ctx: BrowserToolContext, pageId: string | undefined, code: string): Promise<string> {
    return this.turns.run(ctx.sessionId, ctx.signal, async (signal) => {
      const page = this.target(ctx.sessionId, pageId)
      if (this.control.yielded(page)) throw browserError.userTookControl(page.id)
      await this.scripts.admit(ctx, page.url, code, signal)
      const op = await this.enter(ctx, page, signal, 'current')
      return runScript(op, code, (origin, frameUrl) => this.scripts.localOrigin(op.page, origin, frameUrl))
    })
  }

  public openTurn(sessionId: string): void {
    this.turns.open(sessionId)
  }

  public endTurn(sessionId: string): void {
    if (!this.turns.close(sessionId)) return
    this.control.release(sessionId)
    for (const page of this.deps.model.pages(sessionId)) this.memory.detached(page.id)
    this.lease.releaseSession(sessionId)
    this.deps.access.endTurn(sessionId)
  }

  public stopTurn(sessionId: string): void {
    this.turns.stop(sessionId)
  }

  public turnOf(sessionId: string): BrowserTurn | undefined {
    return this.turns.of(sessionId)
  }

  public cursorArrived(seq: number): void {
    this.cursor.arrived(seq)
  }

  public takeOver(pageId: string): void {
    if (this.control.takeOver(pageId)) this.lease.release(pageId)
  }

  public observe(pageId: string, ev: GuestEvent): void {
    switch (ev.kind) {
      case 'synced':
        return this.committed(pageId, ev.url)
      case 'navigated':
        return ev.inPage === true ? this.memory.navigated(pageId, true) : this.committed(pageId, ev.url)
      case 'refused':
        if (this.held(pageId)) this.memory.refused(pageId, ev.url)
        return
      case 'popup':
        if (this.held(pageId)) this.memory.note(pageId, browserNote.popup(pageId, ev.url))
        return
      case 'failed':
        if (ev.code !== ERR_ABORTED) this.memory.of(pageId).failure = ev.reason
    }
  }

  public dialogDismissed(pageId: string, type: string, message: string): void {
    this.memory.note(pageId, browserNote.dialog(pageId, type, message))
  }

  public notes(sessionId: string): string[] {
    return this.deps.model.pages(sessionId).flatMap((page) => this.memory.takeNotes(page.id))
  }

  public forget(pageId: string): void {
    this.control.forget(pageId)
    this.lease.release(pageId)
    this.memory.forget(pageId)
  }

  private onPage<T>(ctx: BrowserToolContext, pageId: string | undefined, fn: (op: PageOp) => Promise<T>): Promise<T> {
    return this.turns.run(ctx.sessionId, ctx.signal, async (signal) => {
      const op = await this.enter(ctx, this.target(ctx.sessionId, pageId), signal, 'current')
      return fn(op)
    })
  }

  private async enter(ctx: BrowserToolContext, page: BrowserPage, signal: AbortSignal, doc: EnterDoc): Promise<PageOp> {
    if (this.control.yielded(page)) throw browserError.userTookControl(page.id)
    if (doc === 'current') await this.gate.admitCurrent(ctx, page.url, this.memory.owns(page.id), signal)
    this.deps.model.setFront(page)
    const handle = await raceSignal(this.deps.guests.attached(page.id, ATTACH_MS), signal)
    if (!handle) throw this.deps.model.find(page.id) ? browserError.browserUnavailable() : browserError.tabGone(page.id)
    await this.lease.acquire(page.id, page.sessionId, handle, signal)
    const now = this.deps.model.find(page.id)
    if (!now) {
      this.forget(page.id)
      throw browserError.tabGone(page.id)
    }
    const stray = doc === 'current' ? this.gate.stray(now.sessionId, now.url, this.memory.owns(now.id)) : undefined
    if (stray) {
      this.letGo(now.id, stray)
      throw stray
    }
    if (this.control.yielded(now)) {
      this.lease.release(now.id)
      throw browserError.userTookControl(now.id)
    }
    const hold = this.control.hold(now, handle)
    const op = this.pageOp(now, handle, AbortSignal.any([signal, hold.signal]))
    if (hold.fresh) await op.cursor(op.memo.point ?? centreOf(await currentViewport(op.cdp, op.memo.navSeq)), false)
    return op
  }

  private pageOp(page: BrowserPage, handle: GuestHandle, signal: AbortSignal): PageOp {
    const memo = this.memory.of(page.id)
    const cdp = boundCdp(handle.cdp, signal)
    const visible = (): boolean => this.deps.model.isShown(page.id) && handle.visible()
    const cursor = (point: [number, number], press: boolean): Promise<void> => {
      memo.point = point
      return this.cursor.move({ sessionId: page.sessionId, pageId: page.id, point, press, wait: visible() }, signal)
    }
    const input = new InputDriver({ cdp, handle, signal, cursor, world: () => worldOf(cdp, memo) })
    return { page, handle, cdp, memo, input, signal, platform: this.deps.platform, visible, cursor }
  }

  private committed(pageId: string, url: string): void {
    const page = this.deps.model.find(pageId)
    if (page?.control !== 'agent') return this.memory.navigated(pageId, false)
    const stray = this.gate.stray(page.sessionId, url, true)
    this.memory.navigated(pageId, false, !stray)
    if (stray) this.letGo(pageId, stray)
  }

  private letGo(pageId: string, reason: Error): void {
    this.control.drop(pageId, reason)
    this.lease.release(pageId)
    this.memory.of(pageId).world = undefined
  }

  private held(pageId: string): boolean {
    return this.deps.model.find(pageId)?.control === 'agent'
  }

  private target(sessionId: string, pageId: string | undefined): BrowserPage {
    const id = pageId ?? this.deps.model.front(sessionId)
    const page = id === null ? undefined : this.deps.model.find(id)
    if (page?.sessionId === sessionId) return page
    throw pageId === undefined ? browserError.noPage() : browserError.tabGone(pageId)
  }
}
