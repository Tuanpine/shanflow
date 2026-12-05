// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../platform/logger'
import { yieldToEventLoop } from '../transcript/stream'
import type { CompactFacts, FactsFile } from './facts-cache'
import type { ScanRequest, ScanResponse } from './facts-scan-protocol'
import type { FactsScanner } from './facts-scanner'

export interface ScanWorker {
  postMessage(request: ScanRequest): void
  on(event: 'message', listener: (response: ScanResponse) => void): unknown
  on(event: 'error', listener: (err: Error) => void): unknown
  on(event: 'exit', listener: (code: number) => void): unknown
  terminate(): Promise<number>
}

export interface PoolOptions {
  size: number
  cacheDir: string | null
  fallback: FactsScanner
  idleMs?: number
  baseTimeoutMs?: number
}

interface Job {
  file: FactsFile
  resolve: (facts: CompactFacts) => void
  reject: (err: Error) => void
}

interface Running {
  id: number
  job: Job
  timer: ReturnType<typeof setTimeout>
}

interface Lane {
  worker: ScanWorker | undefined
  ready: boolean
  running: Running | undefined
}

const IDLE_MS = 60_000
const BASE_TIMEOUT_MS = 30_000
const MIN_BYTES_PER_MS = 10_000
const log = logger('insights')

export class WorkerFactsPool implements FactsScanner {
  private readonly lanes: Lane[]
  private readonly queue: Job[] = []
  private unsorted = false
  private dispatchQueued = false
  private broken = false
  private idleTimer: ReturnType<typeof setTimeout> | undefined
  private nextId = 0

  public constructor(
    private readonly spawn: () => ScanWorker,
    private readonly options: PoolOptions
  ) {
    this.lanes = Array.from({ length: options.size }, () => ({ worker: undefined, ready: false, running: undefined }))
  }

  public scan(file: FactsFile): Promise<CompactFacts> {
    if (this.broken) return this.options.fallback.scan(file)
    clearTimeout(this.idleTimer)
    return new Promise((resolve, reject) => {
      this.queue.push({ file, resolve, reject })
      this.unsorted = true
      this.queueDispatch()
    })
  }

  private queueDispatch(): void {
    if (this.dispatchQueued) return
    this.dispatchQueued = true
    void yieldToEventLoop().then(() => {
      this.dispatchQueued = false
      this.dispatch()
    })
  }

  private dispatch(): void {
    if (this.unsorted) this.queue.sort((a, b) => a.file.size - b.file.size)
    this.unsorted = false
    for (const lane of this.lanes) {
      if (lane.running) continue
      const job = this.queue.pop()
      if (!job) break
      this.run(lane, job)
    }
    if (this.lanes.every((l) => !l.running)) this.armIdle()
  }

  private run(lane: Lane, job: Job): void {
    let worker: ScanWorker
    try {
      worker = lane.worker ??= this.start(lane)
    } catch (err) {
      return this.giveUp(String(err), job)
    }
    const id = ++this.nextId
    const budget = Math.round((this.options.baseTimeoutMs ?? BASE_TIMEOUT_MS) + job.file.size / MIN_BYTES_PER_MS)
    const timer = setTimeout(() => this.recycle(lane, `timed out after ${budget} ms`), budget)
    lane.running = { id, job, timer }
    worker.postMessage({ id, file: job.file, cacheDir: this.options.cacheDir })
  }

  private start(lane: Lane): ScanWorker {
    const worker = this.spawn()
    lane.ready = false
    worker.on('message', (response) => this.receive(lane, worker, response))
    worker.on('error', (err) => this.retire(lane, worker, `crashed: ${err.message}`))
    worker.on('exit', (code) => this.retire(lane, worker, `exited with code ${code}`))
    return worker
  }

  private receive(lane: Lane, worker: ScanWorker, response: ScanResponse): void {
    if (worker !== lane.worker) return
    if ('ready' in response) {
      lane.ready = true
      return
    }
    if (lane.running?.id !== response.id) return
    const { job } = this.finish(lane)!
    if ('facts' in response) job.resolve(response.facts)
    else job.reject(new Error(response.error))
    this.dispatch()
  }

  private finish(lane: Lane): Running | undefined {
    const running = lane.running
    if (running) clearTimeout(running.timer)
    lane.running = undefined
    return running
  }

  private recycle(lane: Lane, reason: string): void {
    const worker = lane.worker
    if (!worker) return
    this.retire(lane, worker, reason)
    void worker.terminate()
  }

  private retire(lane: Lane, worker: ScanWorker, reason: string): void {
    if (worker !== lane.worker) return
    lane.worker = undefined
    const running = this.finish(lane)
    if (!lane.ready) return this.giveUp(reason, running?.job)
    if (running) {
      log.warn(`scan worker ${reason} on ${running.job.file.path}`)
      running.job.reject(new Error(`scan worker ${reason}`))
    }
    this.dispatch()
  }

  private giveUp(reason: string, job: Job | undefined): void {
    if (!this.broken) log.warn(`scan workers unavailable, scanning in process: ${reason}`)
    this.broken = true
    const jobs = this.queue.splice(0)
    if (job) jobs.unshift(job)
    for (const j of jobs) this.options.fallback.scan(j.file).then(j.resolve, j.reject)
  }

  private armIdle(): void {
    clearTimeout(this.idleTimer)
    this.idleTimer = setTimeout(() => this.stopWorkers(), this.options.idleMs ?? IDLE_MS)
    this.idleTimer.unref?.()
  }

  private stopWorkers(): void {
    for (const lane of this.lanes) {
      const worker = lane.worker
      lane.worker = undefined
      void worker?.terminate()
    }
  }
}
