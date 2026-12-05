// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ENGINE_NAME, sessionEngine } from '@shared/codex'
import type { BrowserChord, BrowserDownload, BrowserEvent, BrowserPage, BrowserWindowPush, BrowserWindowRead, Session } from '@shared/protocol'
import type { BrowserWindowSide } from '../ports'

export interface WindowSideDeps {
  subscribe(listener: (e: BrowserEvent) => void): () => void
  pages(sessionId: string): BrowserPage[]
  front(sessionId: string): string | null
  downloads(sessionId: string): BrowserDownload[]
  session(sessionId: string): Session | undefined
  keeps(projectPath: string): boolean
  takeOver(pageId: string): void
}

export class BrowserWindowFeed implements BrowserWindowSide {
  private bound: { sessionId: string; send: (p: BrowserWindowPush) => void; live: boolean } | null = null

  public constructor(private readonly deps: WindowSideDeps) {
    deps.subscribe((e) => {
      if (e.type !== 'menu.command' && e.sessionId === this.bound?.sessionId) this.push({ tool: 'browser', kind: 'event', event: e })
    })
  }

  public bind(sessionId: string, send: (p: BrowserWindowPush) => void): void {
    this.bound = { sessionId, send, live: false }
  }

  public hydrate(sessionId: string): BrowserWindowRead | null {
    const session = this.deps.session(sessionId)
    if (!session) return null
    if (this.bound?.sessionId === sessionId) this.bound.live = true
    const { id, projectId, projectPath, engine, agentSessionId } = session
    return {
      pages: this.deps.pages(sessionId),
      front: this.deps.front(sessionId),
      downloads: this.deps.downloads(sessionId),
      session: { id, projectId, projectPath, ...(engine ? { engine } : {}), ...(agentSessionId ? { agentSessionId } : {}) },
      keepCookies: this.deps.keeps(projectPath)
    }
  }

  public unbind(): void {
    this.bound = null
  }

  public chord(sessionId: string, chord: BrowserChord): boolean {
    if (this.bound?.sessionId !== sessionId) return false
    this.push({ tool: 'browser', kind: 'chord', chord })
    return true
  }

  public blocked(chord: BrowserChord): void {
    this.push({ tool: 'browser', kind: 'chord', chord })
  }

  public refusal(sessionId: string): string | undefined {
    if (!this.deps.pages(sessionId).some((p) => p.control === 'agent')) return undefined
    const session = this.deps.session(sessionId)
    return `${ENGINE_NAME[session ? sessionEngine(session) : 'claude']} is using this page. Take over first.`
  }

  public takeBack(sessionId: string): void {
    for (const page of this.deps.pages(sessionId)) this.deps.takeOver(page.id)
  }

  private push(p: BrowserWindowPush): void {
    if (this.bound?.live) this.bound.send(p)
  }
}
