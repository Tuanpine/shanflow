// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserImage, BrowserScroll } from '@shared/protocol'
import type { MarkShot } from './marks'

const captures = new Map<string, Promise<BrowserImage | null>>()
const taken = new Map<string, BrowserImage | null>()

const snap = (pageId: string): Promise<BrowserImage | null> => window.api.browserSnapshot(pageId).catch(() => null)

export function startCapture(shotId: string, pageId: string): void {
  const capture = snap(pageId)
  captures.set(shotId, capture)
  void capture.then((image) => captures.get(shotId) === capture && taken.set(shotId, image))
}

export function takenCapture(shotId: string): BrowserImage | null {
  return taken.get(shotId) ?? null
}

export function captureOf(shotId: string): Promise<BrowserImage | null> {
  return captures.get(shotId) ?? Promise.resolve(null)
}

export async function settledCapture(shot: Pick<MarkShot, 'id' | 'pageId'>, retake: boolean): Promise<BrowserImage | null> {
  return (await captureOf(shot.id)) ?? (retake ? snap(shot.pageId) : null)
}

export function putCapture(shotId: string, image: BrowserImage | null): void {
  captures.set(shotId, Promise.resolve(image))
  taken.set(shotId, image)
}

export function forgetCapture(shotId: string): void {
  captures.delete(shotId)
  taken.delete(shotId)
}

export interface ViewNow {
  pageId: string
  url: string
  scroll: BrowserScroll
  zoom: number
  key: string
  cssW: number
}

export function sameView(shot: MarkShot, now: ViewNow): boolean {
  return (
    !shot.lent &&
    shot.pageId === now.pageId &&
    shot.url === now.url &&
    Math.abs(shot.scroll.x - now.scroll.x) <= 1 &&
    Math.abs(shot.scroll.y - now.scroll.y) <= 1 &&
    shot.zoom === now.zoom &&
    shot.key === now.key &&
    Math.abs(shot.cssW - now.cssW) < 1
  )
}
