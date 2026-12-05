// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserScroll, BrowserWheel } from '@shared/protocol'
import { withTimeout } from '../abort'

export type WorldRun = (code: string) => Promise<unknown>

export const SCROLL_READ_MS = 300

const READ = '[scrollX, scrollY]'

const num = (v: number): number => (Number.isFinite(v) ? v : 0)

function wheelScript(w: BrowserWheel): string {
  const [x, y, dx, dy] = [w.x, w.y, w.dx, w.dy].map(num)
  return `(() => {
  const dx = ${dx}, dy = ${dy}, root = (el) => el === document.body || el === document.documentElement
  const free = (el) => {
    const s = getComputedStyle(el), sy = /auto|scroll|overlay/.test(s.overflowY), sx = /auto|scroll|overlay/.test(s.overflowX)
    return (sy && ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 0))) ||
      (sx && ((dx > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1) || (dx < 0 && el.scrollLeft > 0)))
  }
  let el = document.elementFromPoint(${x}, ${y})
  while (el && !root(el) && !free(el)) el = el.parentElement
  ;(el && !root(el) ? el : window).scrollBy({ left: dx, top: dy, behavior: 'instant' })
  return [scrollX, scrollY]
})()`
}

export class ScrollReader {
  private last: BrowserScroll | null = null
  private inFlight: Promise<unknown> | null = null

  public constructor(private readonly run: WorldRun) {}

  public read(): Promise<BrowserScroll | null> {
    return this.inFlight ? Promise.resolve(this.last) : this.call(READ)
  }

  public async wheel(w: BrowserWheel): Promise<BrowserScroll | null> {
    while (this.inFlight) await this.inFlight
    return this.call(wheelScript(w))
  }

  private async call(code: string): Promise<BrowserScroll | null> {
    const call = withTimeout(this.run(code), SCROLL_READ_MS, () => undefined)
    this.inFlight = call.catch(() => undefined)
    try {
      const out = await call
      if (Array.isArray(out) && typeof out[0] === 'number' && typeof out[1] === 'number') this.last = { x: out[0], y: out[1] }
    } catch {
    } finally {
      this.inFlight = null
    }
    return this.last
  }
}
