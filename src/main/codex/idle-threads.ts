// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActiveTurns } from './active-turns'
import type { RunRegistry } from './run-registry'
import type { ThreadRouter } from './thread-router'
import { ThreadUnsubscriber, type ThreadUnsubscribeParts } from './thread-unsubscribe'

export const IDLE_THREAD_MS = 2 * 60_000

export interface IdleThreadsParts extends ThreadUnsubscribeParts {
  registry: Pick<RunRegistry, 'busy'>
  activeTurns: Pick<ActiveTurns, 'of'>
  router: Pick<ThreadRouter, 'childrenOf'>
  watched?: { keeps(threadId: string): boolean } | undefined
}

export class IdleThreads {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>()
  private readonly unsubscriber: ThreadUnsubscriber

  public constructor(
    private readonly parts: IdleThreadsParts,
    private readonly delayMs: number = IDLE_THREAD_MS
  ) {
    this.unsubscriber = new ThreadUnsubscriber(parts)
  }

  public released(threadId: string): void {
    this.bound(threadId)
    const timer = setTimeout(() => void this.unsubscribe(threadId), this.delayMs)
    timer.unref?.()
    this.timers.set(threadId, timer)
  }

  public bound(threadId: string): void {
    clearTimeout(this.timers.get(threadId))
    this.timers.delete(threadId)
  }

  public dropped(threadId: string): void {
    this.bound(threadId)
    if (this.unsubscriber.keepDropped(threadId)) void this.unsubscribe(threadId)
  }

  public clear(): void {
    for (const threadId of [...this.timers.keys()]) this.bound(threadId)
    this.unsubscriber.clear()
  }

  private async unsubscribe(threadId: string): Promise<void> {
    this.timers.delete(threadId)
    const handle = this.unsubscriber.loadedOn(threadId)
    if (!handle) return
    const family = [threadId, ...this.parts.router.childrenOf(threadId)]
    if (family.some((id) => this.held(id))) return this.released(threadId)
    await this.unsubscriber.release(handle, threadId, family)
  }

  private held(threadId: string): boolean {
    const { registry, activeTurns, watched } = this.parts
    return registry.busy(threadId) || activeTurns.of(threadId) !== undefined || watched?.keeps(threadId) === true
  }
}
