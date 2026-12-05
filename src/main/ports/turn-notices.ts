// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface TurnNotices {
  inFront(): boolean
  show(notice: { title: string; body: string }, sessionId: string): void
}
