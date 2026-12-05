// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserOwn } from './kit'

export function browserShownId(s: Pick<BrowserOwn, 'browserOn' | 'browserFront'>, sessionId: string, full: boolean): string | null {
  return s.browserOn[sessionId] ?? (full ? (s.browserFront[sessionId] ?? null) : null)
}
