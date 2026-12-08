// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ColdWriteReason, ModelId, OptionOverrides, PromptImage, Session, WakeTask } from '@shared/protocol'
import { isUntitled, placeholderTitle } from '@shared/session-title'
import { isBareCommand } from '@shared/slash-commands'
import { turnConfigFingerprint } from '../../stats/turn-fingerprint'
import type { AgentRun, Ports, PushPromptParams } from '../../ports'
import type { TurnConfigResolver } from './turn-config'
import type { RunRegistry, TurnCtx } from '../run-registry'
import { decideSettlement } from './turn-settlement'
import type { WarmParkManager } from '../warm/warm-park'
import type { WarmPoolSpawner } from '../warm/warm-pool-spawner'
import type { CompactionWindowResolver } from '../compact/compaction-window'
import type { IdleParkController } from '../warm/idle-park'
import type { AutoTitleController } from './turn-title'
import type { RunCallbackFactory } from './run-callbacks'
import type { TurnSeams } from './turn-seams'
import { liveOptions } from './live-options'
import { requireSession } from '../session-lookup'
import { logger } from '../../platform/logger'
import { turnDims } from '../../analytics/usage-dims'

const rlog = logger('turn-runner')

type TurnRunnerPorts = Pick<Ports, 'agent' | 'providers' | 'sessionStore' | 'transcripts' | 'usage'>

export interface TurnRequest {
  sessionId: string
  prompt: string
  perCall: OptionOverrides
  images?: PromptImage[] | undefined
  continuation?: { autoContinued: boolean; carry: PushPromptParams[] } | undefined
  asks?: string[] | undefined
  clientMsgId?: string | undefined
  wake?: WakeTask[] | undefined
}

export interface TurnRunnerParts {
  registry: RunRegistry
  warmPark: WarmParkManager
  spawner: WarmPoolSpawner
  compaction: CompactionWindowResolver
  idlePark: IdleParkController
  titles: AutoTitleController
  callbacks: RunCallbackFactory
}

export class TurnRunner {
  private readonly registry: RunRegistry
  private readonly warmPark: WarmParkManager
  private readonly compaction: CompactionWindowResolver
  private readonly idlePark: IdleParkController

  public constructor(
    private readonly ports: TurnRunnerPorts,
    private readonly config: TurnConfigResolver,
    private readonly parts: TurnRunnerParts,
    private readonly seams: TurnSeams
  ) {
    this.registry = parts.registry
    this.warmPark = parts.warmPark
    this.compaction = parts.compaction
    this.idlePark = parts.idlePark
  }

  public runTurn(req: TurnRequest): void {
    const { sessionId, prompt, perCall, images } = req
    const session = requireSession(this.ports, sessionId)
    if (this.registry.isRunning(sessionId)) {
      throw new Error('A turn is already running for this session.')
    }
    const config = this.config.resolveTurnConfig(session, perCall)
    if (!req.continuation && !isBareCommand(prompt)) this.ports.usage?.count('turn.sent', turnDims(config))
    const fingerprint = turnConfigFingerprint(config)
    const predictedReason = this.warmPark.predictor.coldWriteRisk(sessionId, perCall).reason
    const adopted = this.warmPark.tryAdopt(sessionId, fingerprint, config.model)
    if (adopted) {
      this.adoptRun(adopted, fingerprint, req, predictedReason)
      return
    }
    this.parts.spawner.dropWarmNewAgentId(sessionId)
    if (isUntitled(session.title)) session.title = placeholderTitle(prompt)
    const autoContinued = req.continuation?.autoContinued ?? false
    this.beginTurn(session, { prompt, perCall, images, autoContinued, predictedReason, asks: req.asks }, config.model, fingerprint)
    this.warmPark.recordFingerprint(sessionId, fingerprint)
    rlog.info(
      `[${sessionId.slice(0, 8)}] runTurn → FRESH spawn, model=${config.model} resume=${session.agentSessionId ? 'yes' : 'fresh'}`
    )
    const spawnEnv = {
      ...this.ports.providers?.envForSession(sessionId, config.model),
      ...this.compaction.ceilingEnvFor(sessionId)
    }
    const resumeAt = session.agentSessionId
      ? this.ports.transcripts.resumeAtForRewind(config.cwd, session.agentSessionId)
      : undefined
    const run = this.ports.agent.startTurn({
      ...config,
      ...this.parts.callbacks.forSession(sessionId, session.projectPath),
      sessionId,
      prompt,
      images,
      title: session.customTitle ? session.title : undefined,
      sessionName: session.title,
      resume: session.agentSessionId,
      resumeAt,
      spawnEnv,
      ...(req.wake ? { wake: req.wake } : {})
    })
    this.idlePark.clearIdleDefer(sessionId)
    this.registry.setRun(sessionId, run)
    this.ports.usage?.peak('sessions.running', this.registry.runCount())
    this.registry.advance(sessionId, 'start')
    this.seams.events.publish('reviewSignal', sessionId, 'start')
    this.parts.titles.adoptGeneratedTitle(sessionId, prompt, run)
    const carry = req.continuation?.carry ?? []
    if (carry.length) {
      void (async () => {
        for (const c of carry) await run.steering?.push(c)
      })()
    }
    this.installDoneChain(sessionId, run)
  }

  public attachTurn(sessionId: string, turnId: string): void {
    const session = requireSession(this.ports, sessionId)
    const config = this.config.resolveTurnConfig(session, {})
    this.beginTurn(session, { prompt: '', perCall: {}, autoContinued: false }, config.model, turnConfigFingerprint(config))
    const run = this.ports.agent.startTurn({
      ...config,
      ...this.parts.callbacks.forSession(sessionId, session.projectPath, undefined, { foreign: true }),
      sessionId,
      prompt: '',
      sessionName: session.title,
      resume: session.agentSessionId,
      attach: { turnId }
    })
    this.idlePark.clearIdleDefer(sessionId)
    this.registry.setRun(sessionId, run)
    this.registry.advance(sessionId, 'start')
    this.installDoneChain(sessionId, run)
  }

  private beginTurn(session: Session, ctx: TurnCtx, model: ModelId, fingerprint: string): void {
    this.registry.setCtx(session.id, ctx)
    this.idlePark.ends.forget(session.id)
    this.warmPark.beginWarm(session.id, { model, fingerprint, at: Date.now() })
    if (ctx.prompt !== '/compact') this.warmPark.noteActivity(session.id)
  }

  public installDoneChain(sessionId: string, run: AgentRun): void {
    void run.done
      .then((result) => ({
        needsContinue: !!result?.needsContinue,
        carry: result?.carry ?? [],
        deliberatelyEnded: !!result?.deliberatelyEnded
      }))
      .catch(() => ({ needsContinue: false, carry: [] as PushPromptParams[], deliberatelyEnded: false }))
      .then(({ needsContinue, carry, deliberatelyEnded }) => {
        if (this.registry.liveRun(sessionId) !== run) {
          if (this.warmPark.parkedRun(sessionId) === run) this.warmPark.evict(sessionId)
          this.settleOrphanedTurn(sessionId)
          return
        }
        this.registry.deleteRun(sessionId)
        this.registry.advance(sessionId, 'settle')
        this.seams.gates.cancelGates(sessionId)
        const ctx = this.registry.ctx(sessionId)
        const settlement = decideSettlement(ctx, { needsContinue, deliberatelyEnded })
        if (settlement !== 'settle' && ctx) return this.redrive(sessionId, ctx, settlement, carry)
        this.warmPark.settleWarm(sessionId)
        this.warmPark.clearFingerprint(sessionId)
        this.idlePark.finishTurn(sessionId, { parked: false })
      })
  }

  private settleOrphanedTurn(sessionId: string): void {
    if (this.registry.liveRun(sessionId) || !this.seams.status.isRunning(sessionId)) return
    rlog.info(`[${sessionId.slice(0, 8)}] a parked run ended mid-turn → status settles stopped`)
    this.seams.status.turnSettled(sessionId, 'stopped')
  }

  private redrive(sessionId: string, ctx: TurnCtx, how: 'continue' | 'corpse-adopt', carry: PushPromptParams[]): void {
    const corpse = how === 'corpse-adopt'
    if (corpse) {
      rlog.info(`[${sessionId.slice(0, 8)}] corpse-adopt — re-driving stranded prompt as a fresh spawn`)
      this.warmPark.clearFingerprint(sessionId)
    }
    const continuation = { autoContinued: !corpse || ctx.autoContinued, carry }
    this.runTurn({ sessionId, prompt: ctx.prompt, perCall: ctx.perCall, images: ctx.images, continuation, asks: ctx.asks })
  }

  private adoptRun(run: AgentRun, fingerprint: string, req: TurnRequest, predictedReason?: ColdWriteReason): void {
    const { sessionId, prompt, perCall, images } = req
    this.idlePark.clearIdleDefer(sessionId)
    this.registry.setRun(sessionId, run)
    this.ports.usage?.peak('sessions.running', this.registry.runCount())
    this.registry.advance(sessionId, 'start')
    this.seams.events.publish('reviewSignal', sessionId, 'start')
    const session = requireSession(this.ports, sessionId)
    const warmNewAgentId = this.parts.spawner.consumeWarmNewAgentId(sessionId)
    if (warmNewAgentId && !session.agentSessionId) session.agentSessionId = warmNewAgentId
    const opts = this.config.effectiveOptions(session, perCall)
    const autoContinued = req.continuation?.autoContinued ?? false
    this.beginTurn(
      session,
      { prompt, perCall, images, autoContinued, predictedReason, adoptPending: true, asks: req.asks },
      opts.model,
      fingerprint
    )
    void (async () => {
      await run.steering?.push({
        prompt,
        images,
        ...liveOptions(opts, session),
        autoCompactWindow: this.compaction.liveWindowFor(sessionId),
        clientMsgId: req.clientMsgId,
        ...(req.wake ? { wake: req.wake } : {})
      })
      this.parts.titles.adoptGeneratedTitle(sessionId, prompt, run)
      for (const c of req.continuation?.carry ?? []) await run.steering?.push(c)
    })()
  }
}
