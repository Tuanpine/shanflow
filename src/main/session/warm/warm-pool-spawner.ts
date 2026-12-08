// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'crypto'
import { basename } from 'path'
import { asAgentSessionId, asSessionId, type AgentSessionId, type ModelId, type OptionOverrides, type Project, type Session } from '@shared/protocol'
import { isClaudeSession } from '@shared/engines'
import { NEW_SESSION_TITLE } from '@shared/session-title'
import { turnConfigFingerprint } from '../../stats/turn-fingerprint'
import type { AgentRun, AsideForkParams, CarrySeedParams, Ports, ReviveRunParams, TurnConfig } from '../../ports'
import type { CompactionWindowResolver } from '../compact/compaction-window'
import type { TurnConfigResolver } from '../turn/turn-config'
import type { RunCallbackFactory } from '../turn/run-callbacks'
import type { WarmParkManager } from './warm-park'
import { bootAndPark, type WarmBootDeps } from './warm-boot'
import { logger } from '../../platform/logger'

const slog = logger('warm-pool')

export const PREWARM_DEBOUNCE_MS = 400
export const WARM_FLOOR = 3

export interface WarmSpawnHost {
  isRunning(sessionId: string): boolean
  runCount(): number
  installDoneChain(sessionId: string, run: AgentRun): void
}

export interface WarmSpawnParts {
  warmPark: WarmParkManager
  compaction: CompactionWindowResolver
  callbacks: RunCallbackFactory
}

type WarmPoolSpawnerPorts = Pick<Ports, 'agent' | 'projectStore' | 'providers' | 'sessionStore' | 'transcripts'>

type ResumeParams = Pick<ReviveRunParams, 'sessionId' | 'sessionName' | 'resumeAt' | 'spawnEnv'> & { resume: string }

export class WarmPoolSpawner {
  private preWarmTimer?: ReturnType<typeof setTimeout> | undefined
  private floorTimer?: ReturnType<typeof setTimeout> | undefined
  private warmNewSlot?: { projectId: string; sessionId: string; fingerprint: string } | undefined
  private warmNewAgentId = new Map<string, string>()
  private reviving = new Map<string, Promise<AgentRun | null>>()
  private readonly bootDeps: WarmBootDeps
  private readonly warmPark: WarmParkManager
  private readonly compaction: CompactionWindowResolver
  private readonly callbacks: RunCallbackFactory

  public constructor(
    private readonly ports: WarmPoolSpawnerPorts,
    private readonly config: TurnConfigResolver,
    parts: WarmSpawnParts,
    private readonly host: WarmSpawnHost
  ) {
    this.warmPark = parts.warmPark
    this.compaction = parts.compaction
    this.callbacks = parts.callbacks
    this.bootDeps = { agent: ports.agent, warmPark: parts.warmPark, host }
  }

  public preWarmBoot(): void {
    this.scheduleWarmFloor()
  }

  private scheduleWarmFloor(): void {
    if (this.floorTimer) clearTimeout(this.floorTimer)
    const timer = setTimeout(() => {
      this.floorTimer = undefined
      this.topUpWarmFloor()
    }, PREWARM_DEBOUNCE_MS)
    timer.unref?.()
    this.floorTimer = timer
  }

  private topUpWarmFloor(): void {}

  public preWarm(_sessionId: string): void {
    if (this.preWarmTimer) clearTimeout(this.preWarmTimer)
    this.preWarmTimer = undefined
  }

  public preWarmNew(projectId: string, options?: OptionOverrides): void {
    if (this.preWarmTimer) clearTimeout(this.preWarmTimer)
    const timer = setTimeout(() => {
      this.preWarmTimer = undefined
      const project = this.ports.projectStore.getProject(projectId)
      if (!project) return
      const slot = this.warmNewSlot
      if (slot?.projectId === projectId) {
        if (this.reviving.has(slot.sessionId)) return
        if (
          this.warmPark.parkedRun(slot.sessionId) &&
          slot.fingerprint === this.newSessionFingerprint(slot.sessionId, project, options)
        )
          return
        this.discardWarmNewSlot()
      } else if (slot) {
        this.discardWarmNewSlot()
      }
      void this.warmNewBoot(project, options)
    }, PREWARM_DEBOUNCE_MS)
    timer.unref?.()
    this.preWarmTimer = timer
  }

  private draftNewSession(sessionId: string, project: Project, options: OptionOverrides | undefined): Session {
    const now = Date.now()
    return {
      id: asSessionId(sessionId),
      projectId: project.id,
      projectPath: project.path,
      title: NEW_SESSION_TITLE,
      status: 'idle',
      createdAt: now,
      lastActiveAt: now,
      archived: false,
      ...(options ? { options } : {})
    }
  }

  private newSessionFingerprint(sessionId: string, project: Project, options: OptionOverrides | undefined): string {
    return turnConfigFingerprint(this.config.resolveTurnConfig(this.draftNewSession(sessionId, project, options), {}))
  }

  private discardWarmNewSlot(): void {
    const slot = this.warmNewSlot
    if (!slot) return
    this.warmNewSlot = undefined
    this.warmNewAgentId.delete(slot.sessionId)
    this.warmPark.evict(slot.sessionId)
  }

  private warmNewBoot(project: Project, options: OptionOverrides | undefined): Promise<AgentRun | null> {
    const sessionId = randomUUID()
    const draft = this.draftNewSession(sessionId, project, options)
    const config = this.config.resolveTurnConfig(draft, {})
    if ((config.provider ?? 'anthropic') !== 'anthropic') return Promise.resolve(null)
    const fingerprint = turnConfigFingerprint(config)
    this.warmNewSlot = { projectId: project.id, sessionId, fingerprint }
    slog.info(
      `[${sessionId.slice(0, 8)}] WARM-NEW boot (promptless fresh spawn → park), model=${config.model}`,
      basename(project.path)
    )
    return this.coalesce(sessionId, () =>
      bootAndPark(this.bootDeps, {
        sessionId,
        model: config.model,
        fingerprint,
        reviveParams: {
          ...config,
          ...this.callbacks.forSession(sessionId, project.path, (agentSessionId) =>
            this.warmNewAgentId.set(sessionId, agentSessionId)
          ),
          sessionId,
          sessionName: NEW_SESSION_TITLE,
          spawnEnv: { ...this.compaction.ceilingEnvForSession(draft) }
        },
        isAbandoned: () => this.warmNewSlot?.sessionId !== sessionId && !this.ports.sessionStore.getSession(sessionId),
        onError: () => {
          if (this.warmNewSlot?.sessionId === sessionId) this.warmNewSlot = undefined
          this.warmNewAgentId.delete(sessionId)
        },
        onAbandon: () => this.warmNewAgentId.delete(sessionId)
      })
    )
  }

  public reviveAndPark(sessionId: string): Promise<AgentRun | null> {
    const existing = this.reviving.get(sessionId)
    if (existing) return existing
    const session = this.ports.sessionStore.getSession(sessionId)
    if (!session) throw new Error(`Unknown session: ${sessionId}`)
    const agentSessionId = session.agentSessionId
    if (!agentSessionId || !isClaudeSession(session)) return Promise.resolve(null)
    const config = this.config.resolveTurnConfig(session, {})
    const fingerprint = turnConfigFingerprint(config)
    slog.info(`[${sessionId.slice(0, 8)}] REVIVE (promptless resume → park warm), model=${config.model}`)
    return this.coalesce(sessionId, async () => {
      await this.ports.transcripts.warmChain?.(config.cwd, agentSessionId)
      return bootAndPark(this.bootDeps, {
        sessionId,
        model: config.model,
        fingerprint,
        reviveParams: {
          ...config,
          ...this.callbacks.forSession(sessionId, session.projectPath),
          ...this.resumeOf(session, agentSessionId, config)
        },
        isAbandoned: () => !this.ports.sessionStore.getSession(sessionId)
      })
    })
  }

  public asideForkParams(sessionId: string): AsideForkParams | null {
    const session = this.ports.sessionStore.getSession(sessionId)
    if (!session || !isClaudeSession(session)) return null
    const config = this.config.resolveTurnConfig(session, {})
    const { appTools, checkDiagram } = this.callbacks.forSession(sessionId, session.projectPath)
    const agentSessionId = session.agentSessionId
    const from = agentSessionId
      ? this.resumeOf(session, agentSessionId, config)
      : { sessionId, sessionName: session.title, spawnEnv: this.spawnEnvOf(sessionId, config.model) }
    return { ...config, ...from, appTools, checkDiagram }
  }

  public carrySeedParams(session: Session): Omit<CarrySeedParams, 'agentSessionId'> {
    const config = this.config.resolveTurnConfig(session, {})
    const { appTools, checkDiagram } = this.callbacks.forSession(session.id, session.projectPath)
    const spawnEnv = this.spawnEnvOf(session.id, config.model)
    return { ...config, sessionId: session.id, sessionName: session.title, spawnEnv, appTools, checkDiagram }
  }

  private resumeOf(session: Session, agentSessionId: string, config: TurnConfig): ResumeParams {
    const sessionId = session.id
    return {
      sessionId,
      sessionName: session.title,
      resume: agentSessionId,
      resumeAt: this.ports.transcripts.resumeAtForRewind(config.cwd, agentSessionId),
      spawnEnv: this.spawnEnvOf(sessionId, config.model)
    }
  }

  private spawnEnvOf(sessionId: string, model: ModelId): Record<string, string> {
    return { ...this.ports.providers?.envForSession(sessionId, model), ...this.compaction.ceilingEnvFor(sessionId) }
  }

  private coalesce(sessionId: string, boot: () => Promise<AgentRun | null>): Promise<AgentRun | null> {
    const p = boot()
    this.reviving.set(sessionId, p)
    return p.finally(() => this.reviving.delete(sessionId))
  }

  public takeWarmNewId(projectId: string): string | undefined {
    const slot = this.warmNewSlot
    if (slot?.projectId !== projectId) return undefined
    this.warmNewSlot = undefined
    return slot.sessionId
  }

  public discardWarmNewFor(projectId: string): void {
    if (this.warmNewSlot?.projectId === projectId) this.discardWarmNewSlot()
  }

  public discardWarmNew(): void {
    this.discardWarmNewSlot()
  }

  public revivingSessionIds(): string[] {
    return [...this.reviving.keys()]
  }

  public inFlightRevive(sessionId: string): Promise<AgentRun | null> | undefined {
    return this.reviving.get(sessionId)
  }

  public consumeWarmNewAgentId(sessionId: string): AgentSessionId | undefined {
    const id = this.warmNewAgentId.get(sessionId)
    if (id) this.warmNewAgentId.delete(sessionId)
    return id === undefined ? undefined : asAgentSessionId(id)
  }

  public dropWarmNewAgentId(sessionId: string): void {
    this.warmNewAgentId.delete(sessionId)
  }

  public forget(sessionId: string): void {
    if (this.warmNewSlot?.sessionId === sessionId) this.warmNewSlot = undefined
    this.warmNewAgentId.delete(sessionId)
  }
}
