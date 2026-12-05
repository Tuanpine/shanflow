// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import { logger } from '../platform/logger'
import type { CommandLedger } from './command-ledger'
import type { SubAgentsPort } from './features'
import type { LiveNormalizer } from './normalize'
import { frameIds } from './normalize-events'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { ThreadTokenUsage } from './server/protocol/v2/ThreadTokenUsage'
import type { Turn } from './server/protocol/v2/Turn'
import { reengagementsOf, spawnsOf } from './spawns'
import { threadIdOf } from './thread-router'
import { Waiters } from './waiters'

export interface TurnFramesHost {
  readonly normalizer: LiveNormalizer
  readonly ledger: CommandLedger
  readonly subAgents: Pick<SubAgentsPort, 'spawned' | 'reengaged' | 'parentFrame' | 'childFrame' | 'openCards'>
  emit(e: AgentEvent): void
  ownFrame(n: ServerNotification): void
  adoptChild(parentThreadId: string, childThreadId: string): void
  childTurnStarted(turn: ChildTurn): void
  onTurnEnd(turn: Turn): void
  handOff(): void
  seedUsage(usage: ThreadTokenUsage, threadId: string): void
}

export interface ChildTurn {
  threadId: string
  turnId: string
}

const PENDING_CHILD_GRACE_MS = 5_000
export const CONTINUATION_GRACE_MS = 250

const log = logger('codex/turn')

export class TurnFrames {
  private readonly early: ServerNotification[] = []
  private readonly liveChildTurns = new Map<string, string>()
  private readonly adopted = new Set<string>()
  private readonly pendingChildren = new Map<string, ReturnType<typeof setTimeout>>()
  private readonly continuations = new Set<string>()
  private readonly extraTurns = new Map<string, ChildTurn>()
  private readonly waiters = new Waiters()
  private threadId: string | undefined
  private codexTurnId: string | undefined
  private parentTurn: Turn | undefined
  private continuationGrace: ReturnType<typeof setTimeout> | undefined
  private ended = false
  private lost = false
  private handedOff = false

  public constructor(private readonly host: TurnFramesHost) {}

  public bind(threadId: string): void {
    this.threadId = threadId
  }

  public start(codexTurnId: string): void {
    this.codexTurnId = codexTurnId
    for (const n of this.early.splice(0)) {
      if (n.method === 'thread/tokenUsage/updated' && n.params.turnId !== codexTurnId) this.host.seedUsage(n.params.tokenUsage, n.params.threadId)
      else this.route(n)
    }
    this.waiters.poke()
  }

  public accept(n: ServerNotification): void {
    if (this.codexTurnId === undefined) this.early.push(n)
    else this.route(n)
    this.waiters.poke()
  }

  public serverLost(): void {
    this.lost = true
    this.cancelContinuationGrace()
    for (const child of [...this.pendingChildren.keys()]) this.endGrace(child)
    this.waiters.poke()
  }

  public runThreads(): string[] {
    return this.threadId === undefined ? [] : [this.threadId, ...this.adopted]
  }

  public childTurns(): ChildTurn[] {
    const children = [...this.liveChildTurns].map(([threadId, turnId]) => ({ threadId, turnId }))
    return [...children, ...this.extraTurns.values()]
  }

  public terminal(timeoutMs: number): Promise<void> {
    return this.waiters.until(() => (this.parentTurn !== undefined && !this.extraTurns.size) || this.lost, timeoutMs)
  }

  public parentEnded(): boolean {
    return this.parentTurn !== undefined
  }

  public parentLive(): boolean {
    return this.codexTurnId !== undefined && this.parentTurn === undefined
  }

  public childTurnsEnded(threads: string[], timeoutMs: number): Promise<void> {
    return this.waiters.until(() => this.lost || !threads.some((t) => this.liveChildTurns.has(t)), timeoutMs)
  }

  public async completions(itemIds: string[], timeoutMs: number): Promise<string[]> {
    const pending = (): string[] => itemIds.filter((id) => this.isOpen(id))
    await this.waiters.until(() => this.lost || !pending().length, timeoutMs)
    return pending()
  }

  public lateStarts(known: ReadonlySet<string>, timeoutMs: number): Promise<void> {
    const started = (): boolean => this.host.ledger.openIn(this.runThreads()).some((t) => !known.has(t.itemId))
    return this.waiters.until(() => this.lost || started(), timeoutMs)
  }

  private isOpen(itemId: string): boolean {
    if (this.host.normalizer.openCards().includes(itemId) || this.host.subAgents.openCards().includes(itemId)) return true
    return this.host.ledger.openIn(this.runThreads()).some((t) => t.itemId === itemId)
  }

  private route(n: ServerNotification): void {
    const threadId = threadIdOf(n)
    if (threadId === undefined) return
    if (threadId === this.threadId) this.routeParent(n, threadId)
    else this.routeChild(n, threadId)
  }

  private routeParent(n: ServerNotification, threadId: string): void {
    if (n.method === 'turn/completed') return this.parentCompleted(n.params.turn)
    const { turnId } = frameIds(n)
    if (turnId === undefined || this.isOwnTurn(turnId)) {
      this.host.ownFrame(n)
      this.adoptSpawns(n)
      this.emitAll(this.host.normalizer.accept(n))
      this.host.subAgents.parentFrame(n)
    } else if (n.method === 'item/completed') {
      this.emitAll(this.host.normalizer.acceptLateCompletion(n.params.item))
    } else if (n.method === 'turn/started') {
      this.adoptContinuation(threadId, turnId)
    }
  }

  private isOwnTurn(turnId: string): boolean {
    return turnId === this.codexTurnId || this.continuations.has(turnId)
  }

  private adoptContinuation(threadId: string, turnId: string): void {
    if (this.ended || this.parentTurn === undefined || this.extraTurns.size > 0) {
      log.info(`thread ${threadId} started turn ${turnId}, which the app did not request`)
      return
    }
    this.cancelContinuationGrace()
    this.continuations.add(turnId)
    this.extraTurns.set(turnId, { threadId, turnId })
    this.host.childTurnStarted({ threadId, turnId })
  }

  private routeChild(n: ServerNotification, threadId: string): void {
    this.host.ownFrame(n)
    this.adoptSpawns(n)
    if (n.method === 'turn/started') {
      this.liveChildTurns.set(threadId, n.params.turn.id)
      this.endGrace(threadId)
      this.host.childTurnStarted({ threadId, turnId: n.params.turn.id })
    } else if (n.method === 'turn/completed' && this.liveChildTurns.get(threadId) === n.params.turn.id) {
      this.liveChildTurns.delete(threadId)
      if (this.parentTurn && !this.ended) this.startContinuationGrace()
    }
    this.host.subAgents.childFrame(n, threadId)
    if (n.method === 'turn/completed') this.maybeEnd()
  }

  private adoptSpawns(n: ServerNotification): void {
    for (const spawn of spawnsOf(n)) {
      if (!this.adopt(spawn.childThreadId)) continue
      this.pendingChildren.set(spawn.childThreadId, setTimeout(() => this.graceExpired(spawn.childThreadId), PENDING_CHILD_GRACE_MS))
      this.host.subAgents.spawned(spawn)
      this.host.adoptChild(spawn.spawnerThreadId, spawn.childThreadId)
    }
    for (const again of reengagementsOf(n)) {
      if (!this.adopt(again.childThreadId)) continue
      this.host.subAgents.reengaged(again)
      this.host.adoptChild(again.spawnerThreadId, again.childThreadId)
    }
  }

  private adopt(child: string): boolean {
    if (this.adopted.has(child)) return false
    this.adopted.add(child)
    return true
  }

  private graceExpired(child: string): void {
    this.pendingChildren.delete(child)
    this.maybeEnd()
  }

  private endGrace(child: string): void {
    clearTimeout(this.pendingChildren.get(child))
    this.pendingChildren.delete(child)
  }

  private startContinuationGrace(): void {
    clearTimeout(this.continuationGrace)
    this.continuationGrace = setTimeout(() => {
      this.continuationGrace = undefined
      this.maybeEnd()
    }, CONTINUATION_GRACE_MS)
  }

  private cancelContinuationGrace(): void {
    clearTimeout(this.continuationGrace)
    this.continuationGrace = undefined
  }

  private parentCompleted(turn: Turn): void {
    if (turn.id !== this.codexTurnId && !this.extraTurns.delete(turn.id)) return
    this.parentTurn = turn
    this.maybeEnd()
  }

  private maybeEnd(): void {
    const turn = this.parentTurn
    if (!turn || this.ended) return
    if (turn.status === 'completed' && this.holding()) return this.handOff()
    this.ended = true
    this.cancelContinuationGrace()
    for (const child of [...this.pendingChildren.keys()]) this.endGrace(child)
    this.host.onTurnEnd(turn)
  }

  private handOff(): void {
    if (this.handedOff || (this.liveChildTurns.size === 0 && this.pendingChildren.size === 0)) return
    this.handedOff = true
    this.host.handOff()
  }

  private holding(): boolean {
    return this.liveChildTurns.size > 0 || this.pendingChildren.size > 0 || this.extraTurns.size > 0 || this.continuationGrace !== undefined
  }

  private emitAll(events: AgentEvent[]): void {
    for (const e of events) this.host.emit(e)
  }
}
