// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../platform/logger'
import type { RequestId } from './server/protocol/RequestId'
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
  held?(): boolean
  foreignTurn?(threadId: string, turnId: string): boolean
}

interface HeldRequest {
  req: ServerRequest
  resolve(reply: ServerRequestReply): void
}

export interface RouterLimits {
  threads: number
  framesPerThread: number
}

const DEFAULT_LIMITS: RouterLimits = { threads: 32, framesPerThread: 256 }
export const FOREIGN_BIND_MS = 10_000
const SKIP: ServerRequestReply = { skip: true }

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
  private readonly foreign = new Set<string>()
  private readonly buffers = new Map<string, ServerNotification[]>()
  private readonly pendingForeign = new Map<string, ReturnType<typeof setTimeout>>()
  private readonly parked: HeldRequest[] = []

  public constructor(
    private readonly sinks: RouterSinks,
    private readonly limits: RouterLimits = DEFAULT_LIMITS
  ) {}

  public attach(threadId: string, listener: ThreadListener): () => void {
    this.listeners.set(threadId, listener)
    this.foreign.delete(threadId)
    this.clearForeign(threadId)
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
    this.deliverParked()
  }

  public markForeign(threadId: string): void {
    this.foreign.add(threadId)
  }

  public dispatch(n: ServerNotification): void {
    const threadId = threadIdOf(n)
    if (threadId === undefined) {
      log.debug(`${n.method}: no thread id`)
      return
    }
    if (n.method === 'serverRequest/resolved') this.unpark(n.params.requestId)
    const listener = this.listenerFor(threadId)
    if (listener) listener.onNotification(n)
    else if (this.own.has(threadId)) this.ownIdle(threadId, n)
    else if (this.parents.has(threadId)) this.settledChild(threadId, n)
    else this.buffer(threadId, n)
  }

  public request(req: ServerRequest): Promise<ServerRequestReply> | undefined {
    const id = threadIdOf(req)
    return id === undefined ? undefined : this.listenerFor(id)?.onServerRequest(req)
  }

  public hold(req: ServerRequest): Promise<ServerRequestReply> {
    return new Promise((resolve) => this.parked.push({ req, resolve }))
  }

  public forget(threadId: string): void {
    this.own.delete(threadId)
    this.foreign.delete(threadId)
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
    for (const threadId of [...this.pendingForeign.keys()]) this.clearForeign(threadId)
    for (const held of this.parked.splice(0)) held.resolve(SKIP)
    this.buffers.clear()
    this.parents.clear()
    this.own.clear()
    this.foreign.clear()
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

  private ownIdle(threadId: string, n: ServerNotification): void {
    if (this.pendingForeign.has(threadId)) return this.buffer(threadId, n)
    if (n.method !== 'turn/started' || !this.sinks.held?.()) return this.idle(threadId, n)
    const timer = setTimeout(() => this.clearForeign(threadId), FOREIGN_BIND_MS)
    timer.unref?.()
    this.pendingForeign.set(threadId, timer)
    this.buffer(threadId, n)
    if (this.sinks.foreignTurn?.(threadId, n.params.turn.id) === true) return
    this.clearForeign(threadId)
    this.buffers.delete(threadId)
  }

  private clearForeign(threadId: string): void {
    clearTimeout(this.pendingForeign.get(threadId))
    this.pendingForeign.delete(threadId)
  }

  private deliverParked(): void {
    for (const held of [...this.parked]) {
      const id = threadIdOf(held.req)
      const listener = id === undefined ? undefined : this.listenerFor(id)
      if (!listener) continue
      this.parked.splice(this.parked.indexOf(held), 1)
      void listener.onServerRequest(held.req).then(held.resolve, () => held.resolve(SKIP))
    }
  }

  private unpark(requestId: RequestId): void {
    const at = this.parked.findIndex((held) => held.req.id === requestId)
    if (at >= 0) this.parked.splice(at, 1)[0]?.resolve(SKIP)
  }

  private idle(threadId: string, n: ServerNotification): void {
    if (n.method === 'item/completed') this.sinks.idleFrame(threadId, n)
    else log.debug(`${n.method} on idle thread ${threadId}: dropped`)
  }

  private settledChild(threadId: string, n: ServerNotification): void {
    if (n.method === 'turn/started' && this.ancestor(threadId, this.foreign) !== undefined) {
      return log.debug(`turn/started on child ${threadId} of another client's turn: dropped`)
    }
    if (n.method === 'turn/started') return this.sinks.orphanTurn(threadId, n.params.turn.id)
    const owner = n.method === 'item/completed' ? this.ancestor(threadId, this.own) : undefined
    if (owner !== undefined) this.sinks.idleFrame(owner, n)
    else log.debug(`${n.method} for child ${threadId} of a settled run: dropped`)
  }

  private ancestor(threadId: string, among: ReadonlySet<string>): string | undefined {
    const seen = new Set<string>([threadId])
    for (let id = this.parents.get(threadId); id !== undefined && !seen.has(id); id = this.parents.get(id)) {
      if (among.has(id)) return id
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
