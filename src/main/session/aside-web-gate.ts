// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsideLookup, AsideLookupAnswer } from '@shared/protocol'

export interface AsideWebHost {
  alwaysAllows(sessionId: string, lookup: AsideLookup): boolean
}

export interface WebAsker {
  sessionId: string
  asideId: string
  askId: string
  signal: AbortSignal
  show(lookup: AsideLookup): void
}

interface Card {
  sessionId: string
  settle(answer: AsideLookupAnswer): void
}

const siteKey = (lookup: AsideLookup): string => (lookup.kind === 'search' ? 'search' : `site:${lookup.label}`)

export class AsideWebGate {
  private readonly allowed = new Map<string, Set<string>>()
  private readonly asking = new Map<string, Promise<AsideLookupAnswer>>()
  private readonly cards = new Map<string, Card>()

  public constructor(private readonly host: AsideWebHost) {}

  public async approve(asker: WebAsker, lookup: AsideLookup): Promise<boolean> {
    if (this.host.alwaysAllows(asker.sessionId, lookup)) return true
    const aside = `${asker.sessionId}\n${asker.asideId}`
    const ask = `${aside}\n${asker.askId}`
    const key = siteKey(lookup)
    if (this.allowed.get(aside)?.has(key) || this.allowed.get(ask)?.has(key)) return true
    if (asker.signal.aborted) return false
    const card = `${ask}\n${key}`
    const answer = await (this.asking.get(card) ?? this.open(asker, lookup, card))
    if (answer === 'turn' || answer === 'session') this.grant(answer === 'turn' ? ask : aside, key)
    return answer !== 'deny'
  }

  public answer(sessionId: string, lookupId: string, answer: AsideLookupAnswer): void {
    const card = this.cards.get(lookupId)
    if (card?.sessionId === sessionId) card.settle(answer)
  }

  public decline(sessionId?: string): void {
    for (const card of [...this.cards.values()]) if (sessionId === undefined || card.sessionId === sessionId) card.settle('deny')
  }

  public dropSession(sessionId: string): void {
    this.decline(sessionId)
    for (const aside of [...this.allowed.keys()]) if (aside.startsWith(`${sessionId}\n`)) this.allowed.delete(aside)
  }

  private grant(scope: string, key: string): void {
    this.allowed.set(scope, (this.allowed.get(scope) ?? new Set<string>()).add(key))
  }

  private open(asker: WebAsker, lookup: AsideLookup, card: string): Promise<AsideLookupAnswer> {
    const answer = new Promise<AsideLookupAnswer>((resolve) => {
      const settle = (answer: AsideLookupAnswer): void => {
        asker.signal.removeEventListener('abort', onAbort)
        this.cards.delete(lookup.id)
        this.asking.delete(card)
        resolve(answer)
      }
      const onAbort = (): void => settle('deny')
      asker.signal.addEventListener('abort', onAbort, { once: true })
      this.cards.set(lookup.id, { sessionId: asker.sessionId, settle })
      asker.show({ ...lookup, state: 'asking' })
    })
    this.asking.set(card, answer)
    return answer
  }
}
