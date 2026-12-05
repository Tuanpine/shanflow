// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserControl, BrowserPage } from '@shared/protocol'
import { browserError } from '../errors'
import type { GuestHandle } from '../guest-driver'

export interface ControlModel {
  find(pageId: string): BrowserPage | undefined
  setControl(sessionId: string, pageIds: string[], control: BrowserControl): void
}

interface Hold {
  sessionId: string
  handle: GuestHandle
  abort: AbortController
}

export class AgentControl {
  private readonly holds = new Map<string, Hold>()
  private readonly claims = new Set<string>()

  public constructor(private readonly model: ControlModel) {}

  public hold(page: BrowserPage, handle: GuestHandle): { signal: AbortSignal; fresh: boolean } {
    if (this.yielded(page)) throw browserError.userTookControl(page.id)
    const held = this.holds.get(page.id)
    if (held && held.handle !== handle) {
      held.handle = handle
      handle.setBackgroundThrottling(false)
    }
    if (held) return { signal: held.abort.signal, fresh: false }
    handle.setBackgroundThrottling(false)
    const abort = new AbortController()
    this.holds.set(page.id, { sessionId: page.sessionId, handle, abort })
    this.model.setControl(page.sessionId, [page.id], 'agent')
    return { signal: abort.signal, fresh: true }
  }

  public claim(page: BrowserPage): boolean {
    if (page.control === 'agent') return false
    this.claims.add(page.id)
    return true
  }

  public unclaim(pageId: string): void {
    this.claims.delete(pageId)
  }

  public yielded(page: BrowserPage): boolean {
    return page.control === 'user' || this.claims.has(page.id)
  }

  public takeOver(pageId: string): boolean {
    const page = this.model.find(pageId)
    if (page?.control !== 'agent') return false
    this.model.setControl(page.sessionId, [pageId], 'user')
    this.holds.get(pageId)?.abort.abort(browserError.userTookControl(pageId))
    return true
  }

  public release(sessionId: string): void {
    const released: string[] = []
    for (const [pageId, hold] of this.holds) {
      if (hold.sessionId !== sessionId) continue
      this.letGo(pageId, hold, browserError.stopped())
      released.push(pageId)
    }
    const changed = released.filter((id) => this.model.find(id)?.control !== 'none')
    if (changed.length > 0) this.model.setControl(sessionId, changed, 'none')
  }

  public drop(pageId: string, reason: Error): void {
    const hold = this.holds.get(pageId)
    if (!hold) return
    this.letGo(pageId, hold, reason)
    if (this.model.find(pageId)?.control === 'agent') this.model.setControl(hold.sessionId, [pageId], 'none')
  }

  public forget(pageId: string): void {
    this.holds.get(pageId)?.abort.abort(browserError.tabGone(pageId))
    this.holds.delete(pageId)
    this.claims.delete(pageId)
  }

  private letGo(pageId: string, hold: Hold, reason: Error): void {
    this.holds.delete(pageId)
    hold.abort.abort(reason)
    hold.handle.setBackgroundThrottling(true)
  }
}
