// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserAnnotTarget, BrowserBoxes, BrowserScroll, BrowserWheel } from '@shared/protocol'

export interface BrowserAnnotator {
  start(pageId: string): Promise<{ identity: boolean } | null>
  stop(pageId: string): void
  probe(pageId: string, x: number, y: number, detail?: boolean): Promise<BrowserAnnotTarget | null>
  wheel(pageId: string, wheel: BrowserWheel): Promise<BrowserScroll | null>
  boxes(pageId: string, nodes: number[]): Promise<BrowserBoxes | null>
  scroll(pageId: string): Promise<BrowserScroll | null>
  watchScroll(pageId: string, on: boolean): void
  reset(): void
}
