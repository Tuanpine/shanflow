// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DiagramCheck, DiagramValidator } from '../ports/diagram-validator'
import { logger } from '../platform/logger'
import type { CheckRequest, CheckResponse } from './check-protocol'

export interface CheckWorker {
  postMessage(request: CheckRequest): void
  on(event: 'message', listener: (response: CheckResponse) => void): unknown
  on(event: 'error', listener: (err: Error) => void): unknown
  on(event: 'exit', listener: (code: number) => void): unknown
  terminate(): Promise<number>
}

interface PendingCheck {
  resolve: (check: DiagramCheck) => void
  timer: ReturnType<typeof setTimeout>
}

const CHECK_TIMEOUT_MS = 5_000
const COLD_CHECK_TIMEOUT_MS = 15_000
const log = logger('diagram')

const unchecked = (reason: string): DiagramCheck => ({ status: 'unchecked', reason })

export class WorkerDiagramValidator implements DiagramValidator {
  private worker: CheckWorker | undefined
  private warm = false
  private readonly pending = new Map<number, PendingCheck>()
  private nextId = 0

  public constructor(
    private readonly spawn: () => CheckWorker,
    private readonly timeoutMs = CHECK_TIMEOUT_MS,
    private readonly coldTimeoutMs = COLD_CHECK_TIMEOUT_MS
  ) {}

  public check(code: string): Promise<DiagramCheck> {
    const id = ++this.nextId
    const budget = this.warm ? this.timeoutMs : this.coldTimeoutMs
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.recycle(`check timed out after ${budget} ms`), budget)
      this.pending.set(id, { resolve, timer })
      this.post({ id, code })
    })
  }

  public dispose(): void {
    this.recycle('validator disposed')
  }

  private post(request: CheckRequest): void {
    try {
      this.worker ??= this.start()
      this.worker.postMessage(request)
    } catch (err) {
      this.settle(request.id, unchecked(`checker unavailable: ${String(err)}`))
    }
  }

  private start(): CheckWorker {
    const worker = this.spawn()
    worker.on('message', ({ id, result }) => {
      if (worker === this.worker) this.warm = true
      this.settle(id, result)
    })
    worker.on('error', (err) => this.retire(worker, `checker crashed: ${err.message}`))
    worker.on('exit', (code) => this.retire(worker, `checker exited with code ${code}`))
    return worker
  }

  private recycle(reason: string): void {
    const worker = this.worker
    if (!worker) return
    this.retire(worker, reason)
    void worker.terminate()
  }

  private retire(worker: CheckWorker, reason: string): void {
    if (worker !== this.worker) return
    this.worker = undefined
    this.warm = false
    log.info(`mermaid checker retired: ${reason}`)
    for (const id of [...this.pending.keys()]) this.settle(id, unchecked(reason))
  }

  private settle(id: number, check: DiagramCheck): void {
    const pending = this.pending.get(id)
    if (!pending) return
    this.pending.delete(id)
    clearTimeout(pending.timer)
    pending.resolve(check)
  }
}
