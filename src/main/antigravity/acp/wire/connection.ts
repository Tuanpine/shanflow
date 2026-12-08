// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../../../platform/logger'
import type { LineTransport } from './line-transport'
import { AcpRpcError, ACP_LOCAL } from './rpc-error'
import {
  ACP_ERROR,
  type AgentCapabilities,
  type AgentInfo,
  type ElicitationRequest,
  type InitializeParams,
  type InitializeResult,
  type PermissionRequest,
  type SessionUpdate
} from './types'

export type AcpCloseReason = 'exit' | 'eof' | 'badline'

export type AcpReverseRequest =
  | { method: 'session/request_permission'; params: PermissionRequest }
  | { method: 'elicitation/create'; params: ElicitationRequest }

export type AcpReverseHandler = (req: AcpReverseRequest, signal: AbortSignal) => Promise<unknown>

export type AcpWireTap = (dir: 'out' | 'in', frame: Record<string, unknown>) => void

export const CLIENT_CAPABILITIES: InitializeParams['clientCapabilities'] = {
  session: { compaction: {}, notices: {} },
  elicitation: { form: {} }
}

const INITIALIZE_TIMEOUT_MS = 30_000
const REVERSE_METHODS: ReadonlySet<string> = new Set(['session/request_permission', 'elicitation/create'])
const UPDATE_KINDS: Record<SessionUpdate['sessionUpdate'], true> = {
  user_message_chunk: true,
  agent_message_chunk: true,
  agent_thought_chunk: true,
  tool_call: true,
  tool_call_update: true,
  plan: true,
  available_commands_update: true,
  current_mode_update: true,
  config_option_update: true,
  usage_update: true,
  compaction_update: true,
  compaction_summary_chunk: true,
  session_info_update: true
}

type Frame = Record<string, unknown>
type Id = number | string

interface Pending {
  method: string
  resolve: (result: unknown) => void
  reject: (err: Error) => void
  release: () => void
}

const log = logger('antigravity/acp')

const failClosed: AcpReverseHandler = (req) =>
  Promise.reject(new AcpRpcError(ACP_ERROR.methodNotFound, `no handler for ${req.method}`))

export class AcpConnection {
  private readonly pending = new Map<number, Pending>()
  private readonly reverse = new Map<Id, AbortController>()
  private readonly updateHandlers = new Set<(sessionId: string, update: SessionUpdate) => void>()
  private readonly closeHandlers = new Set<(why: AcpCloseReason, err?: Error) => void>()
  private readonly dropped = new Set<string>()
  private handler: AcpReverseHandler = failClosed
  private nextId = 1
  private updatesOpen = true
  private closedWhy: { why: AcpCloseReason; err?: Error } | undefined
  private capabilities: AgentCapabilities = {}
  private info: AgentInfo = { name: 'unknown' }

  public constructor(
    private readonly transport: LineTransport,
    private readonly tap?: AcpWireTap
  ) {
    transport.onLine((line) => this.receive(line))
    transport.onClose((err) => this.close(err ? 'badline' : 'eof', err))
  }

  public get caps(): AgentCapabilities {
    return this.capabilities
  }

  public get agentInfo(): AgentInfo {
    return this.info
  }

  public get closed(): boolean {
    return this.closedWhy !== undefined
  }

  public async initialize(
    clientInfo: InitializeParams['clientInfo'],
    signal: AbortSignal = AbortSignal.timeout(INITIALIZE_TIMEOUT_MS)
  ): Promise<InitializeResult> {
    const params: InitializeParams = { protocolVersion: 1, clientCapabilities: CLIENT_CAPABILITIES, clientInfo }
    const result = await this.request<InitializeResult>('initialize', params, signal)
    if (result.protocolVersion !== 1) {
      const err = new AcpRpcError(ACP_LOCAL.badVersion, `agy speaks ACP v${String(result.protocolVersion)}, this app speaks v1`)
      this.close('badline', err)
      throw err
    }
    this.capabilities = result.agentCapabilities ?? {}
    this.info = result.agentInfo ?? this.info
    return result
  }

  public request<R>(method: string, params: unknown, signal?: AbortSignal): Promise<R> {
    if (this.closedWhy) return Promise.reject(this.goneError(method))
    if (signal?.aborted) return Promise.reject(new AcpRpcError(ACP_LOCAL.aborted, `${method}: aborted`))
    const id = this.nextId++
    return new Promise<R>((resolve, reject) => {
      const onAbort = (): void => {
        this.pending.delete(id)
        reject(new AcpRpcError(ACP_LOCAL.aborted, `${method}: aborted`))
      }
      signal?.addEventListener('abort', onAbort, { once: true })
      const release = (): void => signal?.removeEventListener('abort', onAbort)
      this.pending.set(id, { method, resolve: resolve as (r: unknown) => void, reject, release })
      this.write({ jsonrpc: '2.0', id, method, params })
    })
  }

  public notify(method: 'session/cancel', params: { sessionId: string }): void {
    if (!this.closedWhy) this.write({ jsonrpc: '2.0', method, params })
  }

  public onUpdate(handler: (sessionId: string, update: SessionUpdate) => void): void {
    this.updateHandlers.add(handler)
  }

  public onRequest(handler: AcpReverseHandler): void {
    this.handler = handler
  }

  public onClose(handler: (why: AcpCloseReason, err?: Error) => void): void {
    if (this.closedWhy) handler(this.closedWhy.why, this.closedWhy.err)
    else this.closeHandlers.add(handler)
  }

  public gateUpdates(open: boolean): void {
    this.updatesOpen = open
  }

  public close(why: AcpCloseReason, err?: Error): void {
    if (this.closedWhy) return
    this.closedWhy = err ? { why, err } : { why }
    for (const [id, p] of this.pending) {
      this.pending.delete(id)
      p.release()
      p.reject(this.goneError(p.method))
    }
    for (const ctrl of this.reverse.values()) ctrl.abort()
    this.reverse.clear()
    const handlers = [...this.closeHandlers]
    this.closeHandlers.clear()
    for (const h of handlers) h(why, err)
  }

  private goneError(method: string): AcpRpcError {
    return new AcpRpcError(ACP_LOCAL.gone, `${method}: agy closed (${this.closedWhy?.why ?? 'closed'})`)
  }

  private write(frame: Frame): void {
    this.tap?.('out', frame)
    this.transport.send(JSON.stringify(frame))
  }

  private receive(line: string): void {
    const frame = parseFrame(line)
    if (!frame) return log.warn(`dropped an unparseable line (${line.length} chars)`)
    this.tap?.('in', frame)
    const { method, id } = frame
    if (typeof method !== 'string') return this.settle(frame)
    if (id !== undefined) return void this.answer(frame, method, id as Id)
    this.notification(method, frame.params)
  }

  private settle(frame: Frame): void {
    const p = typeof frame.id === 'number' ? this.pending.get(frame.id) : undefined
    if (!p) return log.debug(`response for unknown request ${String(frame.id)}`)
    this.pending.delete(frame.id as number)
    p.release()
    const error = frame.error as { code?: unknown; message?: unknown; data?: unknown } | undefined
    if (error) p.reject(new AcpRpcError(Number(error.code), String(error.message), error.data))
    else p.resolve(frame.result)
  }

  private notification(method: string, params: unknown): void {
    if (method === '$/cancel_request') return this.reverse.get((params as { requestId?: Id } | undefined)?.requestId as Id)?.abort()
    if (method !== 'session/update') return this.dropOnce(method)
    const { sessionId, update } = (params ?? {}) as { sessionId?: unknown; update?: { sessionUpdate?: unknown } }
    const kind = update?.sessionUpdate
    if (typeof sessionId !== 'string' || typeof kind !== 'string') return this.dropOnce('session/update (malformed)')
    if (!Object.hasOwn(UPDATE_KINDS, kind)) return this.dropOnce(`sessionUpdate ${kind}`)
    if (!this.updatesOpen) return
    for (const handler of [...this.updateHandlers]) {
      try {
        handler(sessionId, update as SessionUpdate)
      } catch (err) {
        log.error(`update listener threw on ${kind}`, err)
      }
    }
  }

  private async answer(frame: Frame, method: string, id: Id): Promise<void> {
    if (!REVERSE_METHODS.has(method)) {
      this.dropOnce(method)
      return this.write({ jsonrpc: '2.0', id, error: { code: ACP_ERROR.methodNotFound, message: `unsupported: ${method}` } })
    }
    const ctrl = new AbortController()
    this.reverse.set(id, ctrl)
    let reply: Frame
    try {
      reply = { result: await this.handler({ method, params: frame.params } as AcpReverseRequest, ctrl.signal) }
    } catch (err) {
      const code = err instanceof AcpRpcError ? err.code : ACP_LOCAL.internal
      reply = { error: { code, message: err instanceof Error ? err.message : String(err) } }
    } finally {
      this.reverse.delete(id)
    }
    if (!this.closedWhy) this.write({ jsonrpc: '2.0', id, ...reply })
  }

  private dropOnce(what: string): void {
    if (this.dropped.has(what)) return
    this.dropped.add(what)
    log.warn(`dropped an unsupported frame: ${what}`)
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
