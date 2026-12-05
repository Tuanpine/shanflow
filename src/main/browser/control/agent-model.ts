// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserEvent, BrowserOpenResult, BrowserPage, BrowserViewport } from '@shared/protocol'
import type { WebVerdict } from '../local-page'
import type { ControlModel } from './agent-control'

export interface AgentModel extends ControlModel {
  pages(sessionId: string): BrowserPage[]
  front(sessionId: string): string | null
  setFront(page: BrowserPage): void
  isShown(pageId: string): boolean
  verdict(sessionId: string, url: string): WebVerdict | undefined
  open(sessionId: string): BrowserOpenResult
  size(pageId: string, viewport: BrowserViewport | null): void
  close(pageId: string): void
  emit(e: BrowserEvent): void
}
