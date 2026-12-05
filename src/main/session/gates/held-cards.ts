// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import type { StatusFacts } from '../status/status-authority'
import type { PendingGate } from './pending-gate'

export interface HeldCard<M> {
  sessionId: string
  meta: M
}

export interface Release<T, M> {
  meta: M
  answer: T
}

export interface HeldAnswer {
  sessionId: string
  prompt: string
}

export class HeldCards<M> {
  private readonly held = new Map<string, HeldCard<M>>()

  public constructor(
    private readonly emit: (event: AgentEvent) => void,
    private readonly status: Pick<StatusFacts, 'gateSettled'>,
    private readonly onDrop: (meta: M) => void = () => {}
  ) {}

  public hold<T, P>(gate: PendingGate<T, P>, sessionId: string, release: (pending: P) => Release<T, M>): number {
    const taken = gate.takeAll(sessionId)
    for (const { requestId, entry } of taken) {
      const { meta, answer } = release(entry.meta)
      this.held.set(requestId, { sessionId, meta })
      entry.resolve(answer)
    }
    return taken.length
  }

  public take(requestId: string): HeldCard<M> | undefined {
    const card = this.held.get(requestId)
    if (!card) return undefined
    this.held.delete(requestId)
    this.status.gateSettled(card.sessionId, requestId)
    return card
  }

  public has(sessionId: string): boolean {
    for (const card of this.held.values()) if (card.sessionId === sessionId) return true
    return false
  }

  public drop(sessionId: string): void {
    for (const [requestId, card] of this.held) {
      if (card.sessionId !== sessionId) continue
      this.held.delete(requestId)
      this.status.gateSettled(sessionId, requestId)
      this.emit({ type: 'gate.cancelled', sessionId, requestId })
      this.onDrop(card.meta)
    }
  }
}
