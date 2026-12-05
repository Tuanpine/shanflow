// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsideAsk } from '@shared/protocol'
import type { AsideAnswer, AsideFork, AsideForkParams, AsideStream } from '../ports'
import { logger } from '../platform/logger'
import { ForkSlot, UNOPENED, type AsideUnopened } from './aside-fork-slot'

export type { AsideUnopened } from './aside-fork-slot'

const log = logger('asides')

export const ASIDE_FORK_LINGER_MS = 60_000

export interface AsideForkHost {
  forkParams(sessionId: string): AsideForkParams | null
  isRunning(sessionId: string): boolean
  openFork(params: AsideForkParams): AsideFork | null
}

export class AsideForks {
  private readonly pools = new Map<string, ForkSlot[]>()
  private readonly prepared = new Set<string>()

  public constructor(
    private readonly host: AsideForkHost,
    private readonly lingerMs = ASIDE_FORK_LINGER_MS
  ) {}

  public prepare(sessionId: string): void {
    this.prepared.add(sessionId)
    for (const slot of this.slotsOf(sessionId)) stopExpiry(slot)
    this.tidy(sessionId)
  }

  public release(sessionId: string): void {
    this.prepared.delete(sessionId)
    for (const slot of this.slotsOf(sessionId)) this.linger(sessionId, slot)
  }

  public releaseAll(): void {
    for (const sessionId of [...this.prepared]) this.release(sessionId)
  }

  public onTurnStarted(sessionId: string): void {
    for (const slot of this.slotsOf(sessionId)) {
      slot.stale = true
      if (!slot.busy) this.discard(sessionId, slot)
    }
  }

  public onTurnSettled(sessionId: string): void {
    this.onTurnStarted(sessionId)
    this.tidy(sessionId)
  }

  public answersNow(sessionId: string, ask: AsideAsk): boolean {
    const params = this.slotsOf(sessionId).some((s) => s.up) ? this.host.forkParams(sessionId) : null
    return !!params && !!this.pick(sessionId, ask, params)?.up
  }

  public async ask(sessionId: string, ask: AsideAsk, stream: AsideStream): Promise<AsideAnswer | AsideUnopened | null> {
    const params = this.host.forkParams(sessionId)
    if (!params) return UNOPENED
    const slot = this.pick(sessionId, ask, params) ?? this.spawn(sessionId, params)
    if (!slot) return UNOPENED
    stopExpiry(slot)
    const answer = await slot.ask(ask, stream)
    if (!answer || 'unopened' in answer) this.discard(sessionId, slot)
    this.tidy(sessionId)
    return answer
  }

  public dropSession(sessionId: string): void {
    this.prepared.delete(sessionId)
    for (const slot of this.slotsOf(sessionId)) this.discard(sessionId, slot)
  }

  public dispose(): void {
    this.prepared.clear()
    for (const sessionId of [...this.pools.keys()]) this.dropSession(sessionId)
  }

  private slotsOf(sessionId: string): ForkSlot[] {
    return [...(this.pools.get(sessionId) ?? [])]
  }

  private pick(sessionId: string, ask: AsideAsk, params: AsideForkParams): ForkSlot | undefined {
    const free = this.slotsOf(sessionId).filter((s) => s.canTake(ask, params))
    return free.find((s) => s.used) ?? free.find((s) => s.up) ?? free[0]
  }

  private tidy(sessionId: string): void {
    const params = this.host.forkParams(sessionId)
    for (const slot of this.slotsOf(sessionId)) if (!slot.busy && (!params || slot.spent(params))) this.discard(sessionId, slot)
    const used = this.slotsOf(sessionId).filter((s) => s.used)
    if (!this.prepared.has(sessionId)) {
      for (const slot of this.slotsOf(sessionId)) this.linger(sessionId, slot)
      return
    }
    const latest = used.reduce<ForkSlot | undefined>((a, s) => (!a || s.usedAt > a.usedAt ? s : a), undefined)
    for (const slot of used) {
      if (slot === latest) stopExpiry(slot)
      else this.linger(sessionId, slot)
    }
    if (params && !this.host.isRunning(sessionId) && !this.slotsOf(sessionId).some((s) => !s.used)) this.spawn(sessionId, params)
  }

  private spawn(sessionId: string, params: AsideForkParams): ForkSlot | null {
    const fork = this.host.openFork(params)
    if (!fork) return null
    const pool = this.pools.get(sessionId) ?? []
    log.info(`[${sessionId.slice(0, 8)}] aside fork: spawning (${pool.length} up already)`)
    const slot = new ForkSlot(fork, params)
    this.pools.set(sessionId, [...pool, slot])
    return slot
  }

  private discard(sessionId: string, slot: ForkSlot): void {
    stopExpiry(slot)
    slot.fork.close()
    const rest = this.slotsOf(sessionId).filter((s) => s !== slot)
    if (rest.length) this.pools.set(sessionId, rest)
    else this.pools.delete(sessionId)
  }

  private linger(sessionId: string, slot: ForkSlot): void {
    if (slot.expiry) return
    slot.expiry = setTimeout(() => {
      slot.expiry = undefined
      if (!slot.busy) this.discard(sessionId, slot)
    }, this.lingerMs)
    slot.expiry.unref?.()
  }
}

function stopExpiry(slot: ForkSlot): void {
  clearTimeout(slot.expiry)
  slot.expiry = undefined
}
