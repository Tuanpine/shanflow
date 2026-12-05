// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserSavedSite } from '@shared/protocol'

export interface SavedSites {
  has(sessionId: string, host: string): boolean
  list(projectPath: string): BrowserSavedSite[]
  remove(projectPath: string, host: string): BrowserSavedSite[]
  forgetProject(projectPath: string): void
}
