// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot } from '@shared/protocol'
import type { Ports } from '../../ports'
import { turnReply } from '../lineage/report-gist'

export const AWAITED_REPLY_MAX_CHARS = 60_000

interface Waiter {
  settle(reply: string | undefined): void
  abort(): void
}

export class TurnReplies {
  private readonly waiters = new Map<string, Set<Waiter>>()

  public constructor(private readonly ports: Pick<Ports, 'sessionStore' | 'transcripts'>) {}

  public next(sessionId: string, signal?: AbortSignal): Promise<string | undefined> {
    return new Promise((resolve) => {
      const set = this.waiters.get(sessionId) ?? new Set<Waiter>()
      this.waiters.set(sessionId, set)
      const waiter: Waiter = {
        settle: (reply) => {
          set.delete(waiter)
          signal?.removeEventListener('abort', waiter.abort)
          resolve(reply)
        },
        abort: () => waiter.settle(undefined)
      }
      set.add(waiter)
      if (signal?.aborted) return waiter.settle(undefined)
      signal?.addEventListener('abort', waiter.abort, { once: true })
    })
  }

  public onTurnEnded(sessionId: string): void {
    const set = this.waiters.get(sessionId)
    if (!set?.size) return
    const endedAt = Date.now()
    const waiting = [...set]
    void this.read(sessionId, endedAt).then((reply) => {
      for (const w of waiting) w.settle(reply)
    })
  }

  public dropSession(sessionId: string): void {
    for (const w of [...(this.waiters.get(sessionId) ?? [])]) w.settle(undefined)
    this.waiters.delete(sessionId)
  }

  private async read(sessionId: string, endedAt: number): Promise<string | undefined> {
    const session = this.ports.sessionStore.getSession(sessionId)
    if (!session?.agentSessionId) return undefined
    try {
      const page = await this.ports.transcripts.getHistory(sessionRoot(session), session.agentSessionId, { tail: true })
      return turnReply(page, endedAt)?.slice(0, AWAITED_REPLY_MAX_CHARS)
    } catch {
      return undefined
    }
  }
}
