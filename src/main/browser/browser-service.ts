// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  sessionRoot,
  type BrowserControl,
  type BrowserEvent,
  type BrowserNavTarget,
  type BrowserOpenResult,
  type BrowserPage,
  type BrowserViewportPreset,
  type BrowserZoomStep,
  type SessionStatus
} from '@shared/protocol'
import { zoomHeld } from '@shared/browser-zoom'
import type { BrowserHistoryRows, BrowserJars, BrowserPort, BrowserTurn, KeepCookies, SavedSites, SessionStore } from '../ports'
import { AgentBrowser } from './agent-browser'
import { PageAnnotator } from './annotate/annotator'
import type { AgentModel } from './control/agent-model'
import type { GuestDriver, GuestOwner, GuestPage, GuestUnload } from './guest-driver'
import { applyGuestEvent, type GuestEvent } from './guest-events'
import { JarSwitch } from './jar-switch'
import { insideRoot, type Within } from './local-page'
import { PageMenu } from './menu/page-menu'
import { PageAdmission } from './page-admission'
import { PageBook, type PagePatch, type PageStart } from './page-book'
import { PageSizes } from './page-sizes'
import { SiteAccess } from './site-access'
import { snapshotPage } from './snapshot'
import { BrowserWindowFeed } from './window-feed'

export interface BrowserServiceDeps {
  sessions: Pick<SessionStore, 'getSession'>
  guests: GuestDriver
  within?: Within
  platform?: NodeJS.Platform
  access?: SiteAccess
  saved?: Pick<SavedSites, 'has'>
  jars?: BrowserJars
  keep?: KeepCookies
  history?: BrowserHistoryRows
}

const NEW_PAGE: PageStart = { url: '', shows: { kind: 'new' } }
const TURN_OPEN = new Set<SessionStatus>(['running', 'awaiting-input', 'awaiting-permission'])
const WINDOW_KEYS: Readonly<Record<string, string>> = { find: 'KeyF', 'rail.browser': 'KeyL', close: 'KeyW', browserNewPage: 'KeyT' }

export class BrowserService implements BrowserPort, GuestOwner {
  public readonly agent: AgentBrowser
  public readonly snapshot: BrowserPort['snapshot'] = (pageId) => snapshotPage(this.deps.guests, pageId)
  public readonly menu: PageMenu
  public readonly annotate: PageAnnotator
  private readonly book = new PageBook()
  private readonly sizes = new PageSizes(this.book, (sessionId) => this.publish(sessionId))
  private readonly listeners = new Set<(e: BrowserEvent) => void>()
  public readonly window = new BrowserWindowFeed({
    subscribe: (listener) => this.subscribe(listener),
    pages: (sessionId) => this.book.pages(sessionId),
    front: (sessionId) => this.book.front(sessionId),
    downloads: (sessionId) => this.menu.downloads(sessionId),
    session: (sessionId) => this.deps.sessions.getSession(sessionId),
    keeps: (projectPath) => this.deps.keep?.keeps(projectPath) === true,
    takeOver: (pageId) => this.agent.takeOver(pageId)
  })
  private readonly admit: PageAdmission
  private readonly access: SiteAccess
  private readonly jars: JarSwitch
  private readonly shown = new Map<number, string>()

  public constructor(private readonly deps: BrowserServiceDeps) {
    this.admit = new PageAdmission(deps.sessions, deps.within ?? insideRoot)
    this.access = deps.access ?? new SiteAccess(deps.saved)
    const platform = deps.platform ?? process.platform
    this.agent = new AgentBrowser({ model: this.agentModel(), guests: deps.guests, platform, access: this.access })
    const remount = (page: BrowserPage): void => {
      this.annotate.forget(page.id)
      this.patch(page, { jar: page.jar + 1 })
    }
    this.jars = new JarSwitch({ pages: this, guests: deps.guests, remount, jars: deps.jars, keep: deps.keep })
    const keeps = (projectPath: string): boolean => deps.keep?.keeps(projectPath) === true
    const pages = { find: (id: string) => this.book.find(id), pageFacts: (id: string) => this.pageFacts(id) }
    this.menu = new PageMenu({ guests: deps.guests, pages, emit: (e) => this.emit(e), keeps, disk: deps.history })
    const find = (id: string): BrowserPage | undefined => this.book.find(id)
    this.annotate = new PageAnnotator({ guests: deps.guests, find, control: this.agent.control, emit: (e) => this.emit(e) })
  }

  public subscribe(listener: (e: BrowserEvent) => void): () => void {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  public list(): BrowserPage[] {
    return this.book.all()
  }

  public openPage(sessionId: string, address: string | undefined): BrowserOpenResult {
    const root = this.admit.rootOf(sessionId)
    if (root === undefined) return { refused: 'no-session' }
    const page = this.book.open(sessionId, address === undefined ? NEW_PAGE : this.admit.startAt(address, root))
    if (!page) return { refused: 'limit' }
    this.publish(sessionId)
    return { pageId: page.id }
  }

  public closePage(pageId: string): void {
    const page = this.book.find(pageId)
    if (!page) return
    this.annotate.forget(pageId)
    this.agent.forget(pageId)
    this.sizes.forget(pageId)
    this.menu.forgetPage(pageId)
    this.book.close(page)
    this.deps.guests.release(pageId)
    this.publish(page.sessionId)
  }

  public navigate(pageId: string, to: BrowserNavTarget): void {
    this.agent.takeOver(pageId)
    const page = this.book.find(pageId)
    if (!page) return
    if (typeof to === 'string') this.deps.guests.go(pageId, to)
    else this.load(page, to.url)
  }

  public setShown(pageId: string | null, host = 0): void {
    if (pageId === null) this.shown.delete(host)
    else this.shown.set(host, pageId)
    const page = pageId === null ? undefined : this.book.find(pageId)
    if (page) this.toFront(page)
  }

  public guestAttached(pageId: string, webContentsId: number): void {
    if (this.book.find(pageId)) this.deps.guests.bind(pageId, webContentsId)
  }

  public pageFacts(pageId: string): GuestPage | undefined {
    const page = this.book.find(pageId)
    const session = page && this.deps.sessions.getSession(page.sessionId)
    return session && { sessionId: session.id, root: sessionRoot(session), projectPath: session.projectPath }
  }

  public guestEvent(pageId: string, ev: GuestEvent): void {
    const page = this.book.find(pageId)
    if (page) this.agent.observe(pageId, ev)
    if (page) this.menu.observe(pageId, ev)
    if (page && ev.kind === 'gone') this.annotate.forget(pageId)
    const patch = page && applyGuestEvent(page, ev)
    if (page && patch && Object.keys(patch).length > 0) this.patch(page, patch)
  }

  public navigationAllowed(pageId: string, url: string): boolean {
    const page = this.book.find(pageId)
    const verdict = page && this.admit.verdict(page.sessionId, url)
    if (!page || !verdict?.ok) return false
    return page.control !== 'agent' || verdict.host === null || this.access.follows(page.sessionId, verdict.host)
  }

  public unload(pageId: string): GuestUnload {
    const page = this.book.find(pageId)
    const verdict = page && this.admit.verdict(page.sessionId, page.url)
    if (!page || !verdict?.ok || verdict.host === null) return 'leave'
    if (page.control !== 'agent') return 'ask'
    this.agent.dialogDismissed(pageId, 'beforeunload', '')
    return 'stay'
  }

  public openFromPage(sessionId: string, url: string): void {
    const opened = this.openPage(sessionId, url)
    if ('pageId' in opened) this.emit({ type: 'browser.reveal', sessionId, pageId: opened.pageId, user: true })
  }

  public menuCommand(pageId: string, id: string): void {
    const sessionId = this.book.find(pageId)?.sessionId
    const code = WINDOW_KEYS[id]
    if (sessionId !== undefined && code !== undefined && this.window.chord(sessionId, { code, key: '', shift: false, alt: false })) return
    this.emit({ type: 'menu.command', id })
  }

  public cursorArrived(seq: number): void {
    this.agent.cursorArrived(seq)
  }

  public takeOver(pageId: string): void {
    this.agent.takeOver(pageId)
  }

  public setViewport(pageId: string, preset: BrowserViewportPreset | null): void {
    this.sizes.user(pageId, preset)
  }

  public zoom(pageId: string, step: BrowserZoomStep): void {
    const page = this.book.find(pageId)
    const project = this.pageFacts(pageId)?.projectPath
    const same = this.book.all().filter((p) => this.pageFacts(p.id)?.projectPath === project)
    if (page && !zoomHeld(page.url, same)) this.deps.guests.zoom(pageId, step)
  }

  public userInput(pageId: string): void {
    this.agent.takeOver(pageId)
  }

  public onSessionStatus(sessionId: string, status: SessionStatus): void {
    if (TURN_OPEN.has(status)) return this.agent.openTurn(sessionId)
    this.agent.endTurn(sessionId)
    this.sizes.restore(sessionId)
  }

  public stopTurn(sessionId: string): void {
    this.agent.stopTurn(sessionId)
    this.access.revoke(sessionId)
  }

  public turnOf(sessionId: string): BrowserTurn | undefined {
    return this.agent.turnOf(sessionId)
  }

  public async setKeepCookies(projectPath: string, on: boolean): Promise<void> {
    await this.jars.setKeepCookies(projectPath, on)
    if (!on) this.menu.unkept(projectPath)
  }

  public async clearData(projectPath: string): Promise<void> {
    await this.jars.clearData(projectPath)
    this.menu.clearHistory(projectPath)
  }

  public closeSession(sessionId: string): void {
    this.agent.endTurn(sessionId)
    this.access.revoke(sessionId)
    this.menu.forgetSession(sessionId)
    const pages = this.book.pages(sessionId)
    if (pages.length === 0) return
    for (const page of pages) this.annotate.forget(page.id)
    this.book.forgetSession(sessionId)
    for (const page of pages) {
      this.agent.forget(page.id)
      this.sizes.forget(page.id)
      this.menu.forgetPage(page.id)
      this.deps.guests.release(page.id)
    }
    this.publish(sessionId)
  }

  private load(page: BrowserPage, address: string): void {
    const root = this.admit.rootOf(page.sessionId)
    if (root === undefined) return
    const check = this.admit.check(address, root)
    if (check.ok) this.deps.guests.load(page.id, check.url)
    else this.patch(page, { shows: { kind: 'refused', url: check.url } })
  }

  private toFront(page: BrowserPage): void {
    if (this.book.front(page.sessionId) === page.id) return
    this.book.setFront(page)
    this.publish(page.sessionId)
  }

  private setControl(sessionId: string, pageIds: string[], control: BrowserControl): void {
    const changed = pageIds.flatMap((id) => this.book.find(id) ?? []).filter((p) => p.control !== control)
    for (const page of changed) this.book.patch(page, { control })
    if (changed.length > 0) this.publish(sessionId)
  }

  private agentModel(): AgentModel {
    return {
      find: (id) => this.book.find(id),
      pages: (sessionId) => this.book.pages(sessionId),
      front: (sessionId) => this.book.front(sessionId),
      setFront: (page) => this.toFront(page),
      setControl: (sessionId, ids, control) => this.setControl(sessionId, ids, control),
      isShown: (pageId) => [...this.shown.values()].includes(pageId),
      verdict: (sessionId, url) => this.admit.verdict(sessionId, url),
      open: (sessionId) => this.openPage(sessionId, undefined),
      size: (id, viewport) => this.sizes.agent(id, viewport),
      close: (id) => this.closePage(id),
      emit: (e) => this.emit(e)
    }
  }

  private patch(page: BrowserPage, patch: PagePatch): void {
    this.book.patch(page, patch)
    this.publish(page.sessionId)
  }

  private publish(sessionId: string): void {
    this.emit({ type: 'browser.pages', sessionId, pages: this.book.pages(sessionId), front: this.book.front(sessionId) })
  }

  private emit(event: BrowserEvent): void {
    for (const listener of this.listeners) listener(event)
  }
}
