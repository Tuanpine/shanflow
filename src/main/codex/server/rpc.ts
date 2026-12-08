// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../../platform/logger'
import { dropUnknown, isKnownNotification } from './known-wire'
import type { M1Method, ParamsOf, ResponseMap } from './methods'
import type { ServerNotification } from './protocol/ServerNotification'
import type { ServerRequest } from './protocol/ServerRequest'
import { REDACTED, REMOTE_REDACTED, type RemoteMethod, type RemoteWire } from './remote-wire'

export interface LineTransport {
  send(line: string): void
  onLine(cb: (line: string) => void): void
  onClose(cb: (err?: Error) => void): void
}

export type WireDirection = 'out' | 'in'
export type WireTap = (dir: WireDirection, frame: Record<string, unknown>) => void
export type ServerRequestReply = { result: unknown } | { error: { code: number; message: string } } | { skip: true }
export type ServerRequestHandler = (req: ServerRequest) => Promise<ServerRequestReply>

export interface RpcOptions {
  wireTap?: WireTap | undefined
  defaultTimeoutMs?: number | undefined
}

export class RpcError extends Error {
  public constructor(
    public readonly code: number,
    message: string,
    public readonly data?: unknown
  ) {
    super(message)
    this.name = 'RpcError'
  }
}

export const SERVER_GONE = -32099
export const REQUEST_TIMEOUT = -32098
export const SERVER_OVERLOADED = -32001
export const METHOD_NOT_FOUND = -32601
export const INTERNAL_ERROR = -32603

const DEFAULT_TIMEOUT_MS = 30_000
const METHOD_TIMEOUT_MS: Partial<Record<M1Method, number>> = {
  'initialize': 15_000,
  'thread/start': 60_000,
  'thread/resume': 60_000,
  'turn/start': 60_000,
  'turn/interrupt': 10_000,
  'turn/steer': 10_000,
  'thread/unsubscribe': 10_000,
  'thread/fork': 60_000,
  'thread/revert': 60_000,
  'thread/list': 15_000,
  'mcpServerStatus/list': 10_000,
  'config/mcpServer/reload': 10_000,
  'config/value/write': 10_000,
  'mcpServer/oauth/login': 10_000,
  'app/list': 60_000,
  'plugin/list': 60_000,
  'plugin/installed': 60_000,
  'plugin/install': 120_000
}
const REMOTE_TIMEOUT_MS = 10_000
const OVERLOAD_BACKOFF_MS = [250, 500, 1000]
const DRAIN_POLL_MS = 25

interface PendingRequest {
  method: string
  resolve: (result: unknown) => void
  reject: (err: Error) => void
  timer: ReturnType<typeof setTimeout>
  redacted?: true
}

type Frame = Record<string, unknown>

const log = logger('codex/rpc')

const failClosedDefault: ServerRequestHandler = (req) =>
  Promise.resolve({ error: { code: METHOD_NOT_FOUND, message: `Not supported by this client: ${req.method}` } })

export class RpcConnection {
  private readonly pending = new Map<number, PendingRequest>()
  private readonly listeners = new Set<(n: ServerNotification) => void>()
  private readonly closeListeners = new Set<(reason: Error) => void>()
  private handler: ServerRequestHandler = failClosedDefault
  private nextId = 1
  private closedBy: Error | undefined

  public constructor(
    private readonly transport: LineTransport,
    private readonly opts: RpcOptions = {}
  ) {
    transport.onLine((line) => this.receive(line))
    transport.onClose((err) => this.close(err ?? new Error('codex app-server closed the connection')))
  }

  public request<M extends M1Method>(
    method: M,
    params: ParamsOf<M>,
    opts: { timeoutMs?: number } = {}
  ): Promise<ResponseMap[M]> {
    const timeoutMs = opts.timeoutMs ?? METHOD_TIMEOUT_MS[method] ?? this.opts.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS
    return this.retrying(method, () => this.send(method, params, timeoutMs)) as Promise<ResponseMap[M]>
  }

  public requestRemote<M extends RemoteMethod>(method: M, params: RemoteWire[M][0]): Promise<RemoteWire[M][1]> {
    const redacted = REMOTE_REDACTED.has(method)
    return this.retrying(method, () => this.send(method, params, REMOTE_TIMEOUT_MS, redacted)) as Promise<RemoteWire[M][1]>
  }

  private async retrying(method: string, attempt: () => Promise<unknown>): Promise<unknown> {
    for (let i = 0; ; i++) {
      try {
        return await attempt()
      } catch (err) {
        const backoffMs = OVERLOAD_BACKOFF_MS[i]
        if (!(err instanceof RpcError) || err.code !== SERVER_OVERLOADED || backoffMs === undefined) throw err
        log.warn(`${method}: server overloaded, retry ${i + 1} in ${backoffMs}ms`)
        await new Promise((resolve) => setTimeout(resolve, backoffMs))
      }
    }
  }

  public notify(method: 'initialized'): void {
    if (this.closedBy) return
    this.write({ method })
  }

  public onNotification(listener: (n: ServerNotification) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  public onClose(listener: (reason: Error) => void): () => void {
    if (this.closedBy) listener(this.closedBy)
    else this.closeListeners.add(listener)
    return () => {
      this.closeListeners.delete(listener)
    }
  }

  public setServerRequestHandler(handler: ServerRequestHandler): void {
    this.handler = handler
  }

  public inFlight(): number {
    return this.pending.size
  }

  public async drained(timeoutMs: number): Promise<void> {
    const deadline = Date.now() + timeoutMs
    while (this.pending.size > 0 && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, DRAIN_POLL_MS))
  }

  public close(reason: Error): void {
    if (this.closedBy) return
    this.closedBy = reason
    for (const [id, p] of this.pending) {
      clearTimeout(p.timer)
      this.pending.delete(id)
      p.reject(new RpcError(SERVER_GONE, `${p.method}: ${reason.message}`))
    }
    for (const listener of [...this.closeListeners]) listener(reason)
    this.closeListeners.clear()
  }

  private send(method: string, params: unknown, timeoutMs: number, redacted = false): Promise<unknown> {
    if (this.closedBy) return Promise.reject(new RpcError(SERVER_GONE, `${method}: ${this.closedBy.message}`))
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new RpcError(REQUEST_TIMEOUT, `${method}: no response after ${timeoutMs}ms`))
      }, timeoutMs)
      this.pending.set(id, { method, resolve, reject, timer, ...(redacted ? { redacted } : {}) })
      const frame = params === undefined ? { id, method } : { id, method, params }
      this.write(frame, redacted && params !== undefined ? { ...frame, params: REDACTED } : frame)
    })
  }

  private write(frame: Frame, tapped: Frame = frame): void {
    this.tap('out', tapped)
    this.transport.send(JSON.stringify(frame))
  }

  private receive(line: string): void {
    const frame = parseFrame(line)
    if (!frame) {
      log.warn(`dropped an unparseable line (${line.length} chars)`)
      return
    }
    this.tap('in', this.redactedReply(frame) ?? frame)
    if (typeof frame.method === 'string') {
      if (frame.id !== undefined) void this.answerServerRequest(frame)
      else if (isKnownNotification(frame.method)) this.dispatchNotification(frame as unknown as ServerNotification)
      else dropUnknown('notification', frame.method)
    } else if (typeof frame.id === 'number') this.settle(frame.id, frame)
    else log.warn('dropped a frame with neither method nor numeric id')
  }

  private settle(id: number, frame: Frame): void {
    const p = this.pending.get(id)
    if (!p) {
      log.debug(`response for unknown request id ${id}`)
      return
    }
    this.pending.delete(id)
    clearTimeout(p.timer)
    const error = frame.error as { code?: unknown; message?: unknown; data?: unknown } | undefined
    if (error && p.redacted) p.reject(new RpcError(Number(error.code), `${p.method}: ${REDACTED}`))
    else if (error) p.reject(new RpcError(Number(error.code), String(error.message), error.data))
    else p.resolve(frame.result)
  }

  private redactedReply(frame: Frame): Frame | undefined {
    if (typeof frame.method === 'string' || typeof frame.id !== 'number' || !this.pending.get(frame.id)?.redacted) return undefined
    const error = frame.error as { code?: unknown } | undefined
    return error ? { id: frame.id, error: { code: error.code, message: REDACTED } } : { id: frame.id, result: REDACTED }
  }

  private dispatchNotification(n: ServerNotification): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(n)
      } catch (err) {
        log.error(`notification listener threw on ${n.method}`, err)
      }
    }
  }

  private async answerServerRequest(frame: Frame): Promise<void> {
    let reply: ServerRequestReply
    try {
      reply = await this.handler(frame as unknown as ServerRequest)
    } catch (err) {
      log.error(`server request handler threw on ${String(frame.method)}`, err)
      reply = { error: { code: INTERNAL_ERROR, message: 'Internal error' } }
    }
    if (this.closedBy) return
    if ('skip' in reply) {
      log.debug(`server request ${String(frame.id)} resolved server-side: no reply`)
      return
    }
    this.write({ id: frame.id, ...reply })
  }

  private tap(dir: WireDirection, frame: Frame): void {
    try {
      this.opts.wireTap?.(dir, frame)
    } catch (err) {
      log.warn('wire tap threw', err)
    }
  }
}

function parseFrame(line: string): Frame | undefined {
  try {
    const value: unknown = JSON.parse(line)
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Frame) : undefined
  } catch {
    return undefined
  }
}
