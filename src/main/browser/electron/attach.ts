// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WebPreferences } from 'electron'
import { BROWSER_PAGE_TAG } from '@shared/protocol'
import type { GuestPage } from '../guest-driver'
import { webPage, type Within } from '../local-page'
import { partitionFor } from '../partition'

export interface AttachDeps {
  admissible(pageId: string): GuestPage | undefined
  within: Within
  keepsCookies(projectPath: string): boolean
  harden(partition: string): void
}

export type AttachVerdict =
  | { ok: true; pageId: string; page: GuestPage; partition: string }
  | { ok: false; reason: string }

const FOREIGN_PARAMS = ['webpreferences', 'preload', 'disablewebsecurity']

export function admitWebview(prefs: WebPreferences, params: Record<string, unknown>, deps: AttachDeps): AttachVerdict {
  prefs.nodeIntegration = false
  prefs.contextIsolation = true
  prefs.sandbox = true
  prefs.webSecurity = true
  delete prefs.preload
  const tag = typeof params['partition'] === 'string' ? params['partition'] : ''
  if (!tag.startsWith(BROWSER_PAGE_TAG)) return { ok: false, reason: 'not a Browser page' }
  const pageId = tag.slice(BROWSER_PAGE_TAG.length)
  const page = deps.admissible(pageId)
  if (!page) return { ok: false, reason: `no unbound page ${pageId}` }
  if (FOREIGN_PARAMS.some((k) => !!params[k])) return { ok: false, reason: 'foreign webview params' }
  const src = typeof params['src'] === 'string' ? params['src'] : ''
  if (!webPage(src, page.root, deps.within).ok) return { ok: false, reason: 'not a web page' }
  const partition = partitionFor(page.projectPath, deps.keepsCookies(page.projectPath))
  prefs.partition = partition
  params['partition'] = partition
  prefs.transparent = false
  deps.harden(partition)
  return { ok: true, pageId, page, partition }
}

export interface GuestFacts {
  type: string
  host: unknown
  session: unknown
}

export function guestMatches(guest: GuestFacts, want: { host: unknown; session: unknown }): boolean {
  return guest.type === 'webview' && guest.host === want.host && guest.session === want.session
}
