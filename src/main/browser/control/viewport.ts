// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserViewport } from '@shared/protocol'
import { sleep } from '../abort'
import { currentViewport } from '../cdp/capture'
import type { Viewport } from '../cdp/frames'
import type { PageOp } from './page-op'

const POLL_MS = 100
const POLLS = 20
const SCROLLBAR = 24

type Size = BrowserViewport | null

export async function resizePage(op: PageOp, to: Size, apply: (v: Size) => void): Promise<string> {
  const from = op.page.viewport
  apply(to)
  const applied = (now: Viewport): boolean => (to ? takes(now, to) : from === null || !takes(now, from))
  for (let poll = 0; ; poll++) {
    const now = await currentViewport(op.cdp, op.memo.navSeq)
    if (applied(now)) return resized(op.page.id, to, now)
    if (poll === POLLS) return pending(op.page.id, to)
    await sleep(POLL_MS, op.signal)
  }
}

function takes(now: Viewport, v: BrowserViewport): boolean {
  return near(now.cssW, v.width) && (v.height === undefined || near(now.cssH, v.height))
}

function near(measured: number, want: number): boolean {
  const px = Math.round(measured)
  return px <= want && px >= want - SCROLLBAR
}

function resized(pageId: string, to: Size, now: Viewport): string {
  const size = `${Math.round(now.cssW)}×${Math.round(now.cssH)}`
  if (to === null) return `${pageId} fits its panel again, ${size}.`
  const preset = to.preset ? ` (${to.preset})` : ''
  return `${pageId}'s viewport is ${size}${preset}. Take a screenshot to see it.`
}

function pending(pageId: string, to: Size): string {
  const size = to === null ? 'fit its panel' : sizeLabel(to)
  return `${pageId} is set to ${size}, but the page hasn't resized yet (the app window may be minimized); it will when the window is shown.`
}

function sizeLabel(v: BrowserViewport): string {
  return v.height === undefined ? `${v.width} wide` : `${v.width}×${v.height}`
}
