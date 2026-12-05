// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { LiveTurn, type TurnFate } from './live-turn'
import type { ServerNotification } from './server/protocol/ServerNotification'
import { Waiters } from './waiters'

export class ActiveTurns {
  private readonly active = new Map<string, LiveTurn>()
  private readonly waiters = new Waiters()

  public observe(n: ServerNotification): void {
    if (n.method === 'turn/started') this.active.set(n.params.threadId, new LiveTurn(n.params.turn.id, n.params.turn.items))
    else if (n.method === 'turn/completed' && this.of(n.params.threadId) === n.params.turn.id) this.active.delete(n.params.threadId)
    else if (n.method === 'item/started' && this.of(n.params.threadId) === n.params.turnId) this.active.get(n.params.threadId)!.see(n.params.item)
    else return
    this.waiters.poke()
  }

  public markCompact(threadId: string, turnId: string): void {
    const live = this.active.get(threadId)
    if (live?.id !== turnId) return
    live.tagged = true
    this.waiters.poke()
  }

  public of(threadId: string): string | undefined {
    return this.active.get(threadId)?.id
  }

  public clear(): void {
    this.active.clear()
    this.waiters.poke()
  }

  public async ended(threadId: string, turnId: string, timeoutMs: number): Promise<boolean> {
    await this.waiters.until(() => this.fate(threadId, turnId) === 'ended', timeoutMs)
    return this.fate(threadId, turnId) === 'ended'
  }

  public async settle(threadId: string, turnId: string, timeoutMs: number): Promise<TurnFate> {
    await this.waiters.until(() => this.fate(threadId, turnId) !== 'live', timeoutMs)
    return this.fate(threadId, turnId)
  }

  private fate(threadId: string, turnId: string): TurnFate {
    return LiveTurn.fate(this.active.get(threadId), turnId)
  }
}
