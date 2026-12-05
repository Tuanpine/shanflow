// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SavedSites } from '../ports'

export type GrantScope = 'once' | 'turn' | 'session'

interface Grants {
  once: Set<string>
  turn: Set<string>
  session: Set<string>
  opened: Set<string>
  denied: Set<string>
  bypass: boolean
}

const NONE_SAVED: Pick<SavedSites, 'has'> = { has: () => false }

export class SiteAccess {
  private readonly bySession = new Map<string, Grants>()

  public constructor(private readonly saved: Pick<SavedSites, 'has'> = NONE_SAVED) {}

  public allows(sessionId: string, host: string, own: boolean): boolean {
    if (this.saved.has(sessionId, host)) return true
    const grants = this.bySession.get(sessionId)
    if (!grants) return false
    return (
      grants.once.has(host) || grants.turn.has(host) || grants.session.has(host) || (own && grants.opened.has(host))
    )
  }

  public spendOnce(sessionId: string, host: string): void {
    this.bySession.get(sessionId)?.once.delete(host)
  }

  public grant(sessionId: string, host: string, scope: GrantScope): void {
    this.of(sessionId)[scope].add(host)
  }

  public openUnderBypass(sessionId: string, host: string): boolean {
    const grants = this.bySession.get(sessionId)
    if (!grants?.bypass || grants.denied.has(host)) return false
    grants.opened.add(host)
    return true
  }

  public denyForTurn(sessionId: string, host: string): void {
    const grants = this.of(sessionId)
    grants.denied.add(host)
    grants.opened.delete(host)
  }

  public deniedThisTurn(sessionId: string, host: string): boolean {
    return this.bySession.get(sessionId)?.denied.has(host) ?? false
  }

  public setBypass(sessionId: string, bypass: boolean): void {
    this.of(sessionId).bypass = bypass
  }

  public follows(sessionId: string, host: string): boolean {
    return this.allows(sessionId, host, true) || this.openUnderBypass(sessionId, host)
  }

  public endTurn(sessionId: string): void {
    const grants = this.bySession.get(sessionId)
    if (!grants) return
    if (grants.session.size === 0) {
      this.bySession.delete(sessionId)
      return
    }
    grants.once.clear()
    grants.turn.clear()
    grants.opened.clear()
    grants.denied.clear()
    grants.bypass = false
  }

  public revoke(sessionId: string): void {
    this.bySession.delete(sessionId)
  }

  private of(sessionId: string): Grants {
    let grants = this.bySession.get(sessionId)
    if (!grants) {
      grants = {
        once: new Set(),
        turn: new Set(),
        session: new Set(),
        opened: new Set(),
        denied: new Set(),
        bypass: false
      }
      this.bySession.set(sessionId, grants)
    }
    return grants
  }
}
