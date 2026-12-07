// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, AgentEvent } from '@shared/protocol'
import { ENGINES } from '@shared/engines'
import type { ComputerHost, UsageCounter } from '../ports'
import { logger } from '../platform/logger'
import { computerError } from './errors'

const log = logger('computer/hold')

export interface HoldDeps {
  host: ComputerHost
  emit(event: AgentEvent): void
  usage?: UsageCounter | undefined
  stopTurn(sessionId: string): void
  titleOf(sessionId: string): string
}

interface Holder {
  sessionId: string
  engine: AgentEngine
}

export class ComputerHold {
  private holder: Holder | undefined
  private muted = 0

  public constructor(private readonly deps: HoldDeps) {}

  public holds(sessionId: string): boolean {
    return this.holder?.sessionId === sessionId
  }

  public assertFree(sessionId: string): void {
    if (this.holder && this.holder.sessionId !== sessionId) throw computerError.busy(this.deps.titleOf(this.holder.sessionId))
  }

  public take(sessionId: string, engine: AgentEngine): void {
    this.assertFree(sessionId)
    if (this.holder) return
    const { host } = this.deps
    if (!host.listenEscape(() => this.escape())) throw computerError.noEscape()
    this.holder = { sessionId, engine }
    host.protect(true)
    this.deps.emit({ type: 'computer.using', sessionId, engine, using: true })
    host.notify(`${ENGINES[engine].name} is using your computer`, 'Press Esc to stop.')
    this.deps.usage?.count('computerUse.started', { engine })
  }

  public release(sessionId: string): void {
    const holder = this.holder
    if (holder?.sessionId !== sessionId) return
    this.holder = undefined
    this.deps.host.stopEscape()
    this.deps.host.protect(false)
    this.deps.emit({ type: 'computer.using', sessionId, engine: holder.engine, using: false })
  }

  public async withoutEscape<T>(run: () => Promise<T>): Promise<T> {
    if (this.muted++ === 0 && this.holder) this.deps.host.stopEscape()
    try {
      return await run()
    } finally {
      if (--this.muted === 0 && this.holder) this.listen()
    }
  }

  private listen(): void {
    if (!this.deps.host.listenEscape(() => this.escape())) log.warn('Esc shortcut refused by the OS; Stop still works')
  }

  private escape(): void {
    const holder = this.holder
    if (!holder) return
    log.info(`[${holder.sessionId.slice(0, 8)}] Esc pressed: stopping`)
    this.release(holder.sessionId)
    this.deps.stopTurn(holder.sessionId)
  }
}
