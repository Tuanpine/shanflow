// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot } from '@shared/protocol'
import type { SessionStore } from '../ports'
import { normalizeAddress, webPage, type WebVerdict, type Within } from './local-page'
import type { PageStart } from './page-book'

export type AddressCheck = { ok: true; url: string } | { ok: false; url: string }

export class PageAdmission {
  public constructor(
    private readonly sessions: Pick<SessionStore, 'getSession'>,
    private readonly within: Within
  ) {}

  public rootOf(sessionId: string): string | undefined {
    const session = this.sessions.getSession(sessionId)
    return session && sessionRoot(session)
  }

  public check(address: string, root: string): AddressCheck {
    const url = normalizeAddress(address, root)
    const verdict = webPage(url, root, this.within)
    return verdict.ok ? verdict : { ok: false, url }
  }

  public startAt(address: string, root: string): PageStart {
    const check = this.check(address, root)
    if (check.ok) return { url: check.url, shows: { kind: 'page' } }
    return { url: '', shows: { kind: 'refused', url: check.url } }
  }

  public verdict(sessionId: string, url: string): WebVerdict | undefined {
    const root = this.rootOf(sessionId)
    return root === undefined ? undefined : webPage(url, root, this.within)
  }
}
