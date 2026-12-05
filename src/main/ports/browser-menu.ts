// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserFindResult, BrowserFindStep, BrowserHistoryEntry } from '@shared/protocol'

export interface BrowserPageMenu {
  find(pageId: string, text: string, step: BrowserFindStep): Promise<BrowserFindResult>
  stopFind(pageId: string): Promise<void>
  print(pageId: string): Promise<void>
  history(pageId: string): BrowserHistoryEntry[]
  forgetHistory(pageId: string, url: string): void
  cancelDownload(id: string): void
  showDownload(id: string): void
}
