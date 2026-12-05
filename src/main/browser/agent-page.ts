// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage } from '@shared/protocol'
import type { AgentPage } from '../ports'
import type { GuestNav } from './guest-driver'

export function agentPage(page: BrowserPage): AgentPage {
  return { id: page.id, title: page.title, url: page.url }
}

export function withoutHash(url: string): string {
  const i = url.indexOf('#')
  return i < 0 ? url : url.slice(0, i)
}

export function loadUrl(page: BrowserPage, to: GuestNav): string {
  return typeof to === 'object' ? to.url : page.shows.kind === 'unreachable' ? page.shows.url : page.url
}
