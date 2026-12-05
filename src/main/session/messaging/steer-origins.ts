// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { OwnQueued, QueuedMessage } from './message-queue'

export type SteerOrigin = { kind: 'inbound'; msg: QueuedMessage } | { kind: 'own'; item: OwnQueued }

export const MAX_ORIGINS_PER_SESSION = 64

export class SteerOrigins {
  private readonly bySession = new Map<string, Map<string, SteerOrigin>>()

  public record(sessionId: string, clientMsgId: string, origin: SteerOrigin): void {
    this.bySession.set(sessionId, capped(this.bySession.get(sessionId), clientMsgId, origin))
  }

  public take(sessionId: string, clientMsgId: string): SteerOrigin | undefined {
    const origins = this.bySession.get(sessionId)
    const origin = origins?.get(clientMsgId)
    if (!origins || origin === undefined) return undefined
    origins.delete(clientMsgId)
    if (origins.size === 0) this.bySession.delete(sessionId)
    return origin
  }

  public drop(sessionId: string): void {
    this.bySession.delete(sessionId)
  }
}

function capped<V>(entries: Map<string, V> | undefined, key: string, value: V): Map<string, V> {
  const map = entries ?? new Map<string, V>()
  map.delete(key)
  map.set(key, value)
  for (const oldest of map.keys()) {
    if (map.size <= MAX_ORIGINS_PER_SESSION) break
    map.delete(oldest)
  }
  return map
}
