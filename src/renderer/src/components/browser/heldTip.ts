// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage } from '@shared/protocol'
import { zoomHolder } from '@shared/browser-zoom'
import { engineName as engineOf, type BrowserState } from './state/bound'

type HeldState = Pick<BrowserState, 'sessions' | 'browserPages'>

export function heldTip(s: HeldState, page: BrowserPage, opts: { forZoom?: boolean } = {}): string | null {
  if (page.control === 'agent') return `${engineOf(s, page.sessionId)} is using this page`
  if (!opts.forZoom) return null
  const project = s.sessions.find((x) => x.id === page.sessionId)?.projectPath
  const sameProject = Object.entries(s.browserPages)
    .filter(([sessionId]) => s.sessions.find((x) => x.id === sessionId)?.projectPath === project)
    .flatMap(([, pages]) => pages)
  const holder = zoomHolder(page.url, sameProject)
  return holder ? `${engineOf(s, holder.sessionId)} is using this site` : null
}
