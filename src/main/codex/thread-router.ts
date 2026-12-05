// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../platform/logger'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { ServerRequest } from './server/protocol/ServerRequest'
import type { ServerRequestReply } from './server/rpc'

export interface ThreadListener {
  onNotification(n: ServerNotification): void
  onServerRequest(req: ServerRequest): Promise<ServerRequestReply>
  onServerLost(err: Error): void
}

export interface RouterSinks {
  idleFrame(threadId: string, n: ServerNotification): void
  orphanTurn(threadId: string, turnId: string): void
}

export interface RouterLimits {
  threads: number
  framesPerThread: number
}

const DEFAULT_LIMITS: RouterLimits = { threads: 32, framesPerThread: 256 }

const log = logger('codex/router')

export function threadIdOf(n: ServerNotification | ServerRequest): string | undefined {
  const params: unknown = n.params
  if (!isRecord(params)) return undefined
  if (typeof params.threadId === 'string') return params.threadId
  return isRecord(params.thread) && typeof params.thread.id === 'string' ? params.thread.id : undefined
}

export class ThreadRouter {
  private readonly listeners = new Map<string, ThreadListener>()
  private readonly parents = new Map<string, string>()
  private readonly own = new Set<string>()
  private readonly buffers = new Map<string, ServerNotification[]>()

  public constructor(
    private readonly sinks: RouterSinks,
    private readonly limits: RouterLimits = DEFAULT_LIMITS
  ) {}

  public attach(threadId: string, listener: ThreadListener): () => void {
    this.listeners.set(threadId, listener)
    return () => {
      if (this.listeners.get(threadId) === listener) this.listeners.delete(threadId)
    }
  }

  public adoptChild(parentThreadId: string, childThreadId: string): void {
    this.parents.set(childThreadId, parentThreadId)
    const buffered = this.buffers.get(childThreadId) ?? []
    this.buffers.delete(childThreadId)
    for (const n of buffered) this.dispatch(n)
  }

  public markOwn(threadId: string): void {
    this.own.add(threadId)
    const buffered = this.buffers.get(threadId) ?? []
    this.buffers.delete(threadId)
    const listener = this.listeners.get(threadId)
    if (listener) for (const n of buffered) listener.onNotification(n)
  }

  public dispatch(n: ServerNotification): void {
    const threadId = threadIdOf(n)
    if (threadId === undefined) {
      log.debug(`${n.method}: no thread id`)
      return
    }
    const listener = this.listenerFor(threadId)
    if (listener) listener.onNotification(n)
    else if (this.own.has(threadId)) this.idle(threadId, n)
    else if (this.parents.has(threadId)) this.settledChild(threadId, n)
    else this.buffer(threadId, n)
  }

  public request(req: ServerRequest): Promise<ServerRequestReply> | undefined {
    const id = threadIdOf(req)
    return id === undefined ? undefined : this.listenerFor(id)?.onServerRequest(req)
  }

  public forget(threadId: string): void {
    this.own.delete(threadId)
    this.parents.delete(threadId)
    this.buffers.delete(threadId)
  }

  public childrenOf(threadId: string): string[] {
    const found: string[] = []
    const queue = [threadId]
    for (let parent = queue.shift(); parent !== undefined; parent = queue.shift()) {
      for (const [child, of] of this.parents) {
        if (of !== parent || child === threadId || found.includes(child)) continue
        found.push(child)
        queue.push(child)
      }
    }
    return found
  }

  public serverLost(err: Error): void {
    this.buffers.clear()
    this.parents.clear()
    this.own.clear()
    for (const listener of [...this.listeners.values()]) listener.onServerLost(err)
  }

  private listenerFor(threadId: string): ThreadListener | undefined {
    const seen = new Set<string>()
    for (let id: string | undefined = threadId; id !== undefined && !seen.has(id); id = this.parents.get(id)) {
      seen.add(id)
      const listener = this.listeners.get(id)
      if (listener) return listener
    }
    return undefined
  }

  private idle(threadId: string, n: ServerNotification): void {
    if (n.method === 'item/completed') this.sinks.idleFrame(threadId, n)
    else log.debug(`${n.method} on idle thread ${threadId}: dropped`)
  }

  private settledChild(threadId: string, n: ServerNotification): void {
    if (n.method === 'turn/started') return this.sinks.orphanTurn(threadId, n.params.turn.id)
    const owner = n.method === 'item/completed' ? this.ownAncestor(threadId) : undefined
    if (owner !== undefined) this.sinks.idleFrame(owner, n)
    else log.debug(`${n.method} for child ${threadId} of a settled run: dropped`)
  }

  private ownAncestor(threadId: string): string | undefined {
    const seen = new Set<string>([threadId])
    for (let id = this.parents.get(threadId); id !== undefined && !seen.has(id); id = this.parents.get(id)) {
      if (this.own.has(id)) return id
      seen.add(id)
    }
    return undefined
  }

  private buffer(threadId: string, n: ServerNotification): void {
    if (n.method === 'item/commandExecution/outputDelta') return
    const frames = this.buffers.get(threadId) ?? []
    if (!this.buffers.has(threadId)) this.buffers.set(threadId, frames)
    frames.push(n)
    if (frames.length > this.limits.framesPerThread) frames.shift()
    if (this.buffers.size <= this.limits.threads) return
    const oldest = this.buffers.keys().next().value
    if (oldest !== undefined) this.buffers.delete(oldest)
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
