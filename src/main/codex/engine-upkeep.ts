// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ActiveTurns } from './active-turns'
import type { CommandLedger } from './command-ledger'
import type { CommandReaper } from './command-reaper'
import type { IdleDelays } from './env'
import { IdleShutdown, type IdleShutdownParts } from './idle-shutdown'
import { IdleThreads, type IdleThreadsParts } from './idle-threads'
import { reapOrphans } from './orphan-reap'
import type { RunRegistry } from './run-registry'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { ServerExit } from './server/supervisor'

export type UpkeepParts = IdleShutdownParts &
  Omit<IdleThreadsParts, 'activeTurns'> & { registry: RunRegistry; ledger: CommandLedger; reaper: CommandReaper }

export class EngineUpkeep {
  public readonly activeTurns = new ActiveTurns()
  private readonly shutdown: IdleShutdown
  private readonly threads: IdleThreads
  private recyclePending = false

  public constructor(private readonly parts: UpkeepParts, delays: IdleDelays = {}) {
    this.shutdown = new IdleShutdown(parts, delays.serverMs)
    this.threads = new IdleThreads({ ...parts, activeTurns: this.activeTurns }, delays.threadMs)
    parts.registry.watch({ bound: (id) => this.threads.bound(id), released: (id) => this.threads.released(id), settled: () => this.settled() })
  }

  public observe(n: ServerNotification): void { this.activeTurns.observe(n) }
  public touch(): void { this.shutdown.touch() }
  public arm(): void { this.shutdown.arm() }
  public dropThread(threadId: string): void { this.threads.dropped(threadId) }
  public releaseThread(threadId: string): void { this.threads.released(threadId) }

  public recycleWhenIdle(): void {
    this.recyclePending = true
    this.recycleIfIdle()
  }

  public cancelRecycle(): void { this.recyclePending = false }

  private settled(): void {
    this.touch()
    this.recycleIfIdle()
  }

  private recycleIfIdle(): void {
    if (!this.recyclePending || !this.parts.registry.idle()) return
    this.recyclePending = false
    const { supervisor, reaper } = this.parts
    void supervisor.recycle((pid) => reaper.endAll(pid)).catch(() => undefined)
  }

  public serverExited(exit: ServerExit): void {
    this.recyclePending = false
    const orphans = exit.crashed ? this.parts.ledger.openOutside([]) : []
    for (const part of [this.activeTurns, this.threads, this.parts.loaded]) part.clear()
    this.parts.registry.serverExited()
    if (orphans.length) void reapOrphans(this.parts.reaper, orphans, this.parts.reaper.table.cwdOf)
  }
}
