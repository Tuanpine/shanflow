// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserChord, BrowserEvent, BrowserSessionPages } from './browser'
import type { BrowserDownload } from './browser-menu'
import type { Session } from './domain'

export interface BrowserWindowRead extends BrowserSessionPages {
  session: Pick<Session, 'id' | 'projectId' | 'projectPath' | 'engine' | 'agentSessionId'>
  keepCookies: boolean
  downloads: BrowserDownload[]
}

export type BrowserWindowPush = { tool: 'browser' } & (
  | { kind: 'event'; event: Exclude<BrowserEvent, { type: 'menu.command' }> }
  | { kind: 'chord'; chord: BrowserChord }
  | { kind: 'show'; pageId: string }
  | { kind: 'address' }
)

export type BrowserWindowTarget = { pageId: string } | 'address'
