// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserAnnotTarget, BrowserBoxes, BrowserEvent, BrowserPage, BrowserScroll, BrowserWheel } from '@shared/protocol'
import type { BrowserAnnotator } from '../../ports'
import { sleep } from '../abort'
import { boundCdp, type Cdp } from '../cdp/lease'
import type { LayoutMetrics } from '../cdp/frames'
import type { AgentControl } from '../control/agent-control'
import type { GuestDriver, GuestHandle, SpaceSink } from '../guest-driver'
import { probeTarget, readBoxes } from './probe'
import { ScrollReader } from './scroll-reader'

export interface PageAnnotatorDeps {
  guests: GuestDriver
  find: (pageId: string) => BrowserPage | undefined
  control: Pick<AgentControl, 'claim' | 'unclaim'>
  emit: (e: BrowserEvent) => void
}

interface Armed {
  handle: GuestHandle | undefined
  cdp: Cdp | undefined
}

const SETTLE_MS = 50
const SETTLE_MAX_MS = 1000
const NEVER = new AbortController().signal

const same = (a: BrowserScroll | null | undefined, b: BrowserScroll | null | undefined): boolean =>
  !!a && !!b && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5

export class PageAnnotator implements BrowserAnnotator, SpaceSink {
  private readonly armed = new Map<string, Armed>()
  private readonly readers = new Map<string, { handle: GuestHandle; reader: ScrollReader }>()
  private readonly watches = new Map<string, () => void>()
  private readonly settling = new Map<string, { until: number; fresh: boolean }>()
  private readonly told = new Map<string, BrowserScroll>()

  public constructor(private readonly deps: PageAnnotatorDeps) {
    deps.guests.watchSpace(this)
  }

  public async start(pageId: string): Promise<{ identity: boolean } | null> {
    const page = this.deps.find(pageId)
    const was = this.armed.get(pageId)
    if (was) return { identity: !!was.cdp }
    if (!page || !this.deps.control.claim(page)) return null
    const armed: Armed = { handle: undefined, cdp: undefined }
    this.armed.set(pageId, armed)
    armed.handle = await this.deps.guests.attached(pageId, 0)
    const cdp = armed.handle && (await attach(armed.handle))
    if (this.armed.get(pageId) !== armed) {
      if (cdp) armed.handle?.cdp.detach()
      return null
    }
    armed.cdp = cdp
    return { identity: !!cdp }
  }

  public stop(pageId: string): void {
    const armed = this.armed.get(pageId)
    this.armed.delete(pageId)
    this.deps.control.unclaim(pageId)
    if (armed?.cdp) armed.handle?.cdp.detach()
  }

  public probe(pageId: string, x: number, y: number, detail = false): Promise<BrowserAnnotTarget | null> {
    const cdp = this.armed.get(pageId)?.cdp
    return cdp ? probeTarget(cdp, x, y, detail) : Promise.resolve(null)
  }

  public boxes(pageId: string, nodes: number[]): Promise<BrowserBoxes | null> {
    const cdp = this.armed.get(pageId)?.cdp
    return cdp ? readBoxes(cdp, nodes) : Promise.resolve(null)
  }

  public async wheel(pageId: string, wheel: BrowserWheel): Promise<BrowserScroll | null> {
    if (!this.armed.has(pageId)) return null
    const scroll = await (await this.reader(pageId))?.wheel(wheel)
    if (scroll) this.told.set(pageId, scroll)
    return scroll ?? null
  }

  public async scroll(pageId: string): Promise<BrowserScroll | null> {
    const cdp = this.armed.get(pageId)?.cdp
    if (!cdp) return (await (await this.reader(pageId))?.read()) ?? null
    try {
      const v = (await cdp.send<LayoutMetrics>('Page.getLayoutMetrics')).cssVisualViewport
      return { x: v.pageX, y: v.pageY }
    } catch {
      return null
    }
  }

  public watchScroll(pageId: string, on: boolean): void {
    if (!on) return this.unwatch(pageId)
    if (this.watches.has(pageId)) return
    this.watches.set(pageId, this.deps.guests.watchScroll(pageId, () => this.settle(pageId)))
  }

  public annotating(pageId: string): boolean {
    return this.armed.has(pageId)
  }

  public spaceUp(pageId: string): void {
    const sessionId = this.armed.has(pageId) ? this.deps.find(pageId)?.sessionId : undefined
    if (sessionId) this.deps.emit({ type: 'browser.spaceUp', sessionId, pageId })
  }

  public forget(pageId: string): void {
    const sessionId = this.deps.find(pageId)?.sessionId
    const was = this.armed.has(pageId)
    this.stop(pageId)
    this.unwatch(pageId)
    this.readers.delete(pageId)
    if (was && sessionId) this.deps.emit({ type: 'browser.annotateOff', sessionId, pageId })
  }

  public reset(): void {
    for (const pageId of [...this.armed.keys()]) this.stop(pageId)
    for (const pageId of [...this.watches.keys()]) this.unwatch(pageId)
  }

  private unwatch(pageId: string): void {
    this.watches.get(pageId)?.()
    this.watches.delete(pageId)
    this.told.delete(pageId)
  }

  private async reader(pageId: string): Promise<ScrollReader | undefined> {
    const handle = await this.deps.guests.attached(pageId, 0)
    if (!handle) return undefined
    const had = this.readers.get(pageId)
    if (had?.handle === handle) return had.reader
    const reader = new ScrollReader((code) => handle.inWorld(code))
    this.readers.set(pageId, { handle, reader })
    return reader
  }

  private settle(pageId: string): void {
    const run = this.settling.get(pageId)
    const until = Date.now() + SETTLE_MAX_MS
    if (run) return void Object.assign(run, { until, fresh: true })
    const next = { until, fresh: true }
    this.settling.set(pageId, next)
    void this.settleLoop(pageId, next).finally(() => this.settling.delete(pageId))
  }

  private async settleLoop(pageId: string, run: { until: number; fresh: boolean }): Promise<void> {
    let prev: BrowserScroll | null = null
    while (Date.now() < run.until) {
      await sleep(SETTLE_MS, NEVER)
      const fresh = run.fresh
      run.fresh = false
      const now = await this.scroll(pageId)
      if (!now || !this.watches.has(pageId)) return
      this.tell(pageId, now)
      if (!fresh && same(prev, now)) return
      prev = now
    }
  }

  private tell(pageId: string, scroll: BrowserScroll): void {
    const sessionId = this.deps.find(pageId)?.sessionId
    if (!sessionId || same(this.told.get(pageId), scroll)) return
    this.told.set(pageId, scroll)
    this.deps.emit({ type: 'browser.scroll', sessionId, pageId, ...scroll })
  }
}

async function attach(handle: GuestHandle): Promise<Cdp | undefined> {
  if (handle.cdp.attachedNow()) return undefined
  let mine = false
  try {
    handle.cdp.attach()
    mine = true
    const cdp = boundCdp(handle.cdp, NEVER)
    await cdp.send('DOM.enable')
    await cdp.send('Accessibility.enable')
    return cdp
  } catch {
    if (mine) handle.cdp.detach()
    return undefined
  }
}
