// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RunningApp } from './computer'

export interface ComputerHost {
  isOwn(app: RunningApp): boolean
  protect(on: boolean): void
  listenEscape(onEscape: () => void): boolean
  stopEscape(): void
  notify(title: string, body: string): void
}
