// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createInterface } from 'readline'
import type { Readable, Writable } from 'stream'
import { logger } from '../../platform/logger'

export interface HelperChild {
  stdin: Writable
  stdout: Readable
  stderr: Readable
  on(event: 'exit', listener: (code: number | null) => void): unknown
  on(event: 'error', listener: (err: Error) => void): unknown
  kill(): boolean
}

interface HelperReply {
  id: number
  ok: boolean
  result?: unknown
  error?: string
}

interface Pending {
  resolve: (result: unknown) => void
  reject: (err: Error) => void
  timer: ReturnType<typeof setTimeout>
}

const CALL_TIMEOUT_MS = 15_000
const COLD_TIMEOUT_MS = 30_000
const log = logger('computer-helper')

export const asciiJson = (value: unknown): string =>
  JSON.stringify(value).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)

export class HelperRpc {
  private child: HelperChild | undefined
  private warm = false
  private nextId = 0
  private readonly pending = new Map<number, Pending>()

  public constructor(
    private readonly spawn: () => HelperChild,
    private readonly timeoutMs = CALL_TIMEOUT_MS,
    private readonly coldTimeoutMs = COLD_TIMEOUT_MS
  ) {}

  public call<T>(op: string, args: object = {}, timeoutMs = this.timeoutMs): Promise<T> {
    const id = ++this.nextId
    const budget = this.warm ? timeoutMs : Math.max(timeoutMs, this.coldTimeoutMs)
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => this.timeOut(id, op, budget), budget)
      this.pending.set(id, { resolve: resolve as (r: unknown) => void, reject, timer })
      try {
        this.child ??= this.start()
        this.child.stdin.write(`${asciiJson({ id, op, args })}\n`)
      } catch (err) {
        this.settle(id, { id, ok: false, error: `The input helper could not start: ${String(err)}` })
      }
    })
  }

  public close(): void {
    const child = this.child
    if (!child) return
    this.retire(child, 'The input helper was closed')
    child.kill()
  }

  private start(): HelperChild {
    const child = this.spawn()
    this.warm = false
    child.on('error', (err) => this.retire(child, `The input helper failed: ${err.message}`))
    child.on('exit', (code) => this.retire(child, `The input helper exited (code ${code})`))
    child.stdin.on('error', (err: Error) => log.warn('helper stdin', err.message))
    child.stderr.on('data', (d: Buffer) => log.warn(d.toString().trim()))
    createInterface({ input: child.stdout }).on('line', (line) => this.onLine(child, line))
    return child
  }

  private onLine(child: HelperChild, line: string): void {
    let reply: HelperReply
    try {
      reply = JSON.parse(line) as HelperReply
    } catch {
      if (line.trim()) log.warn('helper said', line)
      return
    }
    if (child === this.child) this.warm = true
    this.settle(reply.id, reply)
  }

  private settle(id: number, reply: HelperReply): void {
    const pending = this.pending.get(id)
    if (!pending) return
    this.pending.delete(id)
    clearTimeout(pending.timer)
    if (reply.ok) pending.resolve(reply.result)
    else pending.reject(new Error(reply.error ?? 'The input helper failed'))
  }

  private timeOut(id: number, op: string, budget: number): void {
    this.settle(id, { id, ok: false, error: `The input helper did not answer "${op}" within ${budget / 1000} s` })
    this.close()
  }

  private retire(child: HelperChild, reason: string): void {
    if (child !== this.child) return
    this.child = undefined
    for (const id of [...this.pending.keys()]) this.settle(id, { id, ok: false, error: reason })
  }
}
