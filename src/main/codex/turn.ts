// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'node:crypto'
import type { AgentEvent } from '@shared/protocol'
import { coalesceDeltas, DELTA_COALESCE_MS, OUTPUT_COALESCE_MS, type CoalescedEmit } from '../platform/delta-coalescer'
import { logger } from '../platform/logger'
import type { AgentRun, StartTurnParams, SteerControl, SteerStopVerdict, TurnEnd } from '../ports'
import { steerTraits } from '../steer-traits'
import type { CommandLedger } from './command-ledger'
import type { CommandReaper } from './command-reaper'
import { failureNotice, startErrorCopy } from './errors'
import type { RunFeatures } from './features'
import type { ItemIndex } from './item-index'
import type { LateSink } from './run-registry'
import type { CodexSessionTitles } from './session-title'
import type { KnownChildren } from './known-children'
import type { TurnWorkStore } from './m3-seams'
import { canonicalPaths } from './options'
import { runResult, SERVER_LOST, type RunCore, type RunResult } from './run-hosts'
import { buildRunParts, type RunParts } from './run-parts'
import type { Turn } from './server/protocol/v2/Turn'
import type { CodexServerHandle } from './server/supervisor'
import { interruptTurn, type StopMode } from './stop'
import type { OpenerDeps } from './thread-open'
import type { ThreadListener, ThreadRouter } from './thread-router'
import type { UsageTotals } from './codex-turn-usage'
import { Deferred } from './waiters'

export interface CodexRunDeps extends OpenerDeps {
  disposing(): boolean
  router: ThreadRouter
  ledger: CommandLedger
  reaper: CommandReaper
  items: ItemIndex
  children: KnownChildren
  features: RunFeatures
  turnWork?: TurnWorkStore | undefined
  usageTotals?: UsageTotals | undefined
  titles?: Pick<CodexSessionTitles, 'title' | 'name'> | undefined
  register(threadId: string, run: CodexRun, sink: LateSink): () => void
  trackStop(threadId: string, flow: Promise<void>): void
}

const log = logger('codex/turn')

export function startCodexTurn(deps: CodexRunDeps, params: StartTurnParams): AgentRun {
  return new CodexRun(deps, canonicalPaths(params))
}

export class CodexRun implements AgentRun {
  public readonly done: Promise<RunResult>
  public readonly steering: SteerControl = {
    lands: 'fold',
    push: (p) => this.parts.steer.push(p),
    recoverOnStop: () => this.recoverSteersOnStop()
  }
  private readonly turnId = randomUUID()
  private readonly outcome = new Deferred<RunResult>()
  private readonly startedTurn = new Deferred<string | undefined>()
  private readonly emit: CoalescedEmit
  private readonly parts: RunParts
  private readonly bindings: Array<() => void> = []
  private detachBus = (): void => undefined
  private returned: SteerStopVerdict[] = []
  private stopFlow: Promise<void> | undefined
  private handle: CodexServerHandle | undefined
  private threadId: string | undefined
  private latched = false
  private silent = false
  private ended = false
  private finished = false
  private reported: TurnEnd | undefined

  public constructor(
    private readonly deps: CodexRunDeps,
    private readonly params: StartTurnParams
  ) {
    const { sessionId, status } = params
    this.done = this.outcome.promise
    this.emit = coalesceDeltas((e) => this.emitUnlessSilent(e), DELTA_COALESCE_MS, OUTPUT_COALESCE_MS)
    this.parts = buildRunParts(deps, params, this.core(), { onTurnEnd: (turn) => this.onTurnEnd(turn) })
    const wake = params.wake
    this.emit({ type: 'turn.started', sessionId, turnId: this.turnId, steerTraits: steerTraits(this.steering), ...(wake ? { wake } : {}) })
    status.turnAnnounced('app')
    void Promise.resolve().then(() => this.run())
  }

  public interrupt(): Promise<void> {
    return this.stopWith('stop')
  }

  public generateSessionTitle(prompt: string): Promise<string | null> {
    return this.deps.titles?.title({ ...this.params, prompt }) ?? Promise.resolve(null)
  }

  public adoptedTitle(title: string): void {
    if (this.threadId !== undefined) void this.deps.titles?.name(this.threadId, title)
  }

  private async recoverSteersOnStop(): Promise<SteerStopVerdict[]> {
    this.latchStop()
    if (this.parts.frames.parentLive()) await this.parts.stopper.interruptParent()
    return this.parts.steer.recoverOnStop()
  }

  public stopBackgroundTask(taskId: string): Promise<void> {
    return this.parts.subAgents.stop(taskId)
  }

  public kill(): void {
    this.silent = true
    this.parts.requests.cancelAll('kill')
    this.parts.steer.returnUnfolded()
    if (this.deps.disposing()) {
      this.keepPartial()
      this.latchStop()
      this.ended = true
      this.finish()
      return
    }
    void this.stopWith('kill')
    this.outcome.resolve(runResult(this.parts.normalizer.compacted))
  }

  private stopWith(mode: StopMode): Promise<void> {
    if (this.ended) return this.stopFlow ?? Promise.resolve()
    const flow = this.parts.stopper.stop(mode)
    if (this.stopFlow === undefined) {
      this.stopFlow = flow
      if (this.threadId !== undefined) this.deps.trackStop(this.threadId, flow)
      void flow.then(() => this.end())
    }
    return flow
  }

  private async run(): Promise<void> {
    if (this.ended || this.latched) return this.abandon()
    try {
      const host = { stopped: () => this.latched, ended: () => this.ended, bind: this.bind.bind(this) }
      const codexTurnId = await this.parts.start(host)
      if (codexTurnId === null) return this.end()
      if (codexTurnId === undefined) return this.abandon()
      if (this.ended) return this.orphaned(codexTurnId)
      this.parts.frames.start(codexTurnId)
      this.startedTurn.resolve(codexTurnId)
    } catch (err) {
      this.startFailed(err)
    }
  }

  private orphaned(turnId: string): void {
    const { handle, threadId } = this
    if (!handle || threadId === undefined || this.deps.disposing()) return
    log.warn(`[${this.params.sessionId.slice(0, 8)}] turn ${turnId} started after its Stop ended: interrupting it`)
    void interruptTurn(handle.rpc, { threadId, turnId })
  }

  private bind(threadId: string, handle: CodexServerHandle): void {
    for (const release of this.bindings.splice(0)) release()
    this.handle = handle
    this.threadId = threadId
    this.deps.loaded.mark(threadId, handle.generation)
    this.parts.frames.bind(threadId)
    const { sessionId, cwd } = this.params
    const listener: ThreadListener = {
      onNotification: (n) => {
        if (!this.parts.requests.observe(n)) this.parts.frames.accept(n)
      },
      onServerRequest: (req) => this.parts.requests.handle(req),
      onServerLost: () => this.serverLost()
    }
    const sink = { sessionId, cwd, emit: (e: AgentEvent): void => this.emitUnlessSilent(e) }
    this.detachBus = this.deps.appTools.attach(threadId, this.turnId)
    this.bindings.push(this.deps.router.attach(threadId, listener), this.deps.register(threadId, this, sink), this.detachBus)
    this.deps.router.markOwn(threadId)
  }

  private startFailed(err: unknown): void {
    if (this.ended) return
    const { message, failure } = failureNotice(startErrorCopy(err), this.parts.opener.serverVersion())
    if (this.latched) log.info(`[${this.params.sessionId.slice(0, 8)}] start ended under Stop: ${message}`)
    else {
      this.returned = this.parts.steer.returnUnfolded()
      this.reported = this.parts.outcomes.fail(message, failure)
    }
    this.abandon()
  }

  private serverLost(): void {
    this.parts.frames.serverLost()
    this.parts.requests.cancelAll('lost')
    if (this.ended || this.latched) return
    if (this.deps.disposing()) {
      this.silent = true
      this.keepPartial()
    } else {
      this.returned = this.parts.steer.returnUnfolded()
      this.parts.subAgents.settleStopped()
      this.reported = this.parts.outcomes.fail(SERVER_LOST)
    }
    this.abandon()
  }

  private onTurnEnd(turn: Turn): void {
    if (this.ended) return
    const work = this.parts.meter.turnEnded(this.latched ? { ...turn, status: 'interrupted' } : turn, this.threadId)
    if (this.latched) return
    this.parts.opener.turnEnded()
    this.returned = this.parts.steer.returnUnfolded()
    this.parts.subAgents.settleStopped()
    this.reported = this.parts.outcomes.turnEnded(turn, work)
    this.end()
  }

  private keepPartial(): void {
    const partial = this.parts.normalizer.streamingPartial()
    if (partial?.text.trim()) this.params.onInterruptedPartial?.(partial.itemId, partial.text)
  }

  private abandon(): void {
    this.startedTurn.resolve(undefined)
    this.end()
  }

  private end(): void {
    if (this.ended) return
    this.ended = true
    if (this.stopFlow) void this.stopFlow.then(() => this.finish())
    else this.finish()
  }

  private finish(): void {
    if (this.finished) return
    this.finished = true
    this.startedTurn.resolve(undefined)
    this.parts.requests.cancelAll('finish')
    this.parts.subAgents.dispose()
    const { turnId, returned } = this
    const { normalizer } = this.parts
    const end: TurnEnd = this.reported ?? { end: this.latched ? 'interrupted' : 'completed' }
    const extra = returned.length ? { returnedSteers: returned } : {}
    const point = this.parts.changes.take(this.parts.outcomes.anchor)
    if (point && !this.silent) this.guarded('onChangePoint', () => this.params.onChangePoint?.(point))
    this.guarded('onTurnComplete', () =>
      this.params.onTurnComplete?.({ turnId, ...end, needsContinue: false, compacted: normalizer.compacted, ...extra })
    )
    for (const release of this.bindings.splice(0)) release()
    this.outcome.resolve({ ...runResult(normalizer.compacted), ...this.parts.opener.continuation() })
  }

  private guarded(callback: string, call: () => void): void {
    try {
      call()
    } catch (err) {
      log.error(`[${this.params.sessionId.slice(0, 8)}] ${callback} threw`, err)
    }
  }

  private latchStop(): void {
    this.latched = true
    this.detachBus()
    this.parts.normalizer.suspendContent()
    this.parts.requests.cancelAll('stop')
  }

  private emitUnlessSilent(e: AgentEvent): void {
    if (!this.silent) this.params.emit(e)
  }

  private core(): RunCore {
    const { deps, params } = this
    return {
      sessionId: params.sessionId,
      turnId: this.turnId,
      cwd: params.cwd,
      deps,
      params,
      frames: () => this.parts.frames,
      normalizer: () => this.parts.normalizer,
      emit: (e) => this.emit(e),
      flushDeltas: () => this.emit.flush(),
      latchStop: () => this.latchStop(),
      flags: () => ({ latched: this.latched, ended: this.ended, silent: this.silent }),
      threadId: () => this.threadId,
      server: () => this.handle,
      codexTurnId: () => this.startedTurn.promise,
      codexTurnIdWithin: (ms) => this.startedTurn.within(ms, undefined),
      anchor: () => this.parts.outcomes.anchor
    }
  }
}
