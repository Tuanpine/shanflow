// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../platform/logger'
import type { CommandReaper } from './command-reaper'
import type { RunRegistry } from './run-registry'
import type { CodexServerHandle } from './server/supervisor'

export const IDLE_SHUTDOWN_MS = 10 * 60_000

export interface IdleShutdownParts {
  supervisor: { current(): CodexServerHandle | undefined; recycle(beforeKill: (pid: number) => Promise<void>): Promise<void> }
  registry: Pick<RunRegistry, 'idle'>
  reaper: Pick<CommandReaper, 'endAll'>
  remote?: { held(): boolean } | undefined
}

const log = logger('codex/engine')

export class IdleShutdown {
  private lastMs: number
  private timer: ReturnType<typeof setTimeout> | undefined

  public constructor(
    private readonly parts: IdleShutdownParts,
    private readonly thresholdMs: number = IDLE_SHUTDOWN_MS,
    private readonly now: () => number = Date.now
  ) {
    this.lastMs = now()
  }

  public touch(): void {
    this.lastMs = this.now()
    this.schedule(this.thresholdMs)
  }

  public arm(): void {
    if (this.timer === undefined) this.schedule(this.thresholdMs)
  }

  public check(): void {
    const { supervisor, registry, reaper } = this.parts
    const handle = supervisor.current()
    if (!handle) return
    const idleMs = this.now() - this.lastMs
    if (idleMs < this.thresholdMs) return this.schedule(this.thresholdMs - idleMs)
    if (!registry.idle() || this.parts.remote?.held()) return this.schedule(this.thresholdMs)
    log.info(`codex app-server generation ${handle.generation} idle for ${Math.round(idleMs / 1000)} s: shutting it down`)
    void supervisor.recycle((pid) => reaper.endAll(pid)).catch((err: unknown) => log.warn(`idle shutdown failed: ${String(err)}`))
  }

  private schedule(ms: number): void {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = undefined
      this.check()
    }, ms)
    this.timer.unref?.()
  }
}
