// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import type { ItemCompletion } from './cards'
import type { Turn } from './server/protocol/v2/Turn'

export interface SettledCards {
  openCards(): string[]
  unsettledCards(): string[]
}

export class CardSettlement implements SettledCards {
  private readonly shown = new Set<string>()
  private readonly open = new Set<string>()
  private readonly unsettled = new Set<string>()

  public fresh<C extends { id: string }>(cards: C[], status: 'running' | 'done'): C[] {
    const fresh = cards.filter((card) => !this.shown.has(card.id))
    for (const card of fresh) {
      this.shown.add(card.id)
      if (status === 'running') this.open.add(card.id)
    }
    return fresh
  }

  public completed(c: ItemCompletion): void {
    this.open.delete(c.actionId)
    if (c.status === 'running' && this.shown.has(c.actionId)) this.unsettled.add(c.actionId)
  }

  public isOpen(id: string): boolean {
    return this.open.has(id)
  }

  public openCards(): string[] {
    return [...this.open]
  }

  public unsettledCards(): string[] {
    return [...this.unsettled]
  }

  public settle(status: Turn['status']): string[] {
    const ids = cardsToSettle(status, this)
    for (const id of ids) {
      this.open.delete(id)
      this.unsettled.delete(id)
    }
    return ids
  }
}

export function cardsToSettle(status: Turn['status'], cards: SettledCards): string[] {
  const unsettled = cards.unsettledCards()
  return status === 'interrupted' || status === 'failed' ? [...cards.openCards(), ...unsettled] : unsettled
}

export function interruptedCards(sessionId: string, actionIds: string[]): AgentEvent[] {
  return actionIds.map((actionId) => ({ type: 'action.updated', sessionId, actionId, status: 'error', resultLabel: 'interrupted' }))
}
