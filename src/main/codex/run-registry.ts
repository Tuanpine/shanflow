// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { setTimeout as sleep } from 'node:timers/promises'
import type { AgentEvent } from '@shared/protocol'
import { logger } from '../platform/logger'
import type { AgentRun } from '../ports'
import type { CommandLedger } from './command-ledger'
import { lateCompletionEvents } from './normalize-events'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { CodexRun } from './turn'

export interface LateSink {
  sessionId: string
  cwd: string
  emit: (e: AgentEvent) => void
}

export interface RunLifecycle {
  bound(threadId: string): void
  released(threadId: string): void
  settled(): void
}

const log = logger('codex/engine')

export class RunRegistry {
  private readonly runs = new Map<string, CodexRun>()
  private readonly unsettled = new Set<AgentRun>()
  private readonly resuming = new Map<AgentRun, string>()
  private readonly lateSinks = new Map<string, LateSink>()
  private readonly stopFlows = new Map<string, Promise<void>>()
  private lifecycle: RunLifecycle | undefined

  public constructor(
    private readonly ledger: CommandLedger,
    private readonly onSettle: () => void
  ) {}

  public watch(lifecycle: RunLifecycle): void {
    this.lifecycle = lifecycle
  }

  public started(run: AgentRun, resumeThreadId: string | undefined): void {
    this.unsettled.add(run)
    if (resumeThreadId !== undefined) this.resuming.set(run, resumeThreadId)
    const settled = (): void => {
      this.unsettled.delete(run)
      this.resuming.delete(run)
      this.settled()
    }
    void run.done.then(settled, settled)
  }

  public register(threadId: string, run: CodexRun, sink: LateSink): () => void {
    if (this.runs.has(threadId)) log.warn(`thread ${threadId} already has a live run; the newer run takes its frames`)
    this.runs.set(threadId, run)
    this.resuming.delete(run)
    this.lateSinks.set(threadId, sink)
    this.lifecycle?.bound(threadId)
    return () => {
      if (this.runs.get(threadId) === run) {
        this.runs.delete(threadId)
        this.lifecycle?.released(threadId)
      }
      this.settled()
    }
  }

  public trackStop(threadId: string, flow: Promise<void>): void {
    this.stopFlows.set(threadId, flow)
    void flow.then(() => {
      if (this.stopFlows.get(threadId) === flow) this.stopFlows.delete(threadId)
      this.settled()
    })
  }

  public async stopEnded(threadId: string, timeoutMs: number): Promise<void> {
    const flow = this.stopFlows.get(threadId)
    if (!flow) return
    const timeout = new AbortController()
    await Promise.race([flow, sleep(timeoutMs, undefined, { signal: timeout.signal }).catch(() => undefined)])
    timeout.abort()
  }

  public lateFrame(threadId: string, n: ServerNotification): void {
    const sink = this.lateSinks.get(threadId)
    if (n.method !== 'item/completed' || !sink) return
    for (const e of lateCompletionEvents(sink.sessionId, n.params.item, sink.cwd)) sink.emit(e)
  }

  public idle(): boolean {
    return this.runs.size === 0 && this.unsettled.size === 0 && this.stopFlows.size === 0 && this.ledger.openOutside([]).length === 0
  }

  public busy(threadId: string): boolean {
    const resumed = [...this.resuming.values()].includes(threadId)
    return resumed || this.runs.has(threadId) || this.stopFlows.has(threadId) || this.ledger.openIn([threadId]).length > 0
  }

  public dropSession(sessionId: string): string[] {
    const threads = [...this.lateSinks].filter(([, sink]) => sink.sessionId === sessionId).map(([threadId]) => threadId)
    for (const threadId of threads) this.lateSinks.delete(threadId)
    return threads
  }

  public forgetThread(threadId: string): void {
    this.lateSinks.delete(threadId)
  }

  public serverExited(): void {
    this.lateSinks.clear()
  }

  private settled(): void {
    this.onSettle()
    this.lifecycle?.settled()
  }
}
