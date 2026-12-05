// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_PAGE_LIMIT } from '@shared/protocol'
import type { BrowserPagesSlice } from './state/pages'

export function newPageIn(s: Pick<BrowserPagesSlice, 'browserPages' | 'newBrowserPage'>, sessionId: string): void {
  if ((s.browserPages[sessionId]?.length ?? 0) < BROWSER_PAGE_LIMIT) void s.newBrowserPage(sessionId)
}
