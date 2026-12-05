// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { OptionOverrides, WarmDescriptor } from '@shared/protocol'
import { SCHEMA_VERSION } from '@shared/protocol'
import { isCodexSession } from '@shared/codex'
import { fingerprintDiff } from '../../stats/turn-fingerprint'
import type { AgentRun, Ports } from '../../ports'
import type { TurnConfigResolver } from '../turn/turn-config'
import { logger } from '../../platform/logger'
import { EVICT_FREE_MIN_IDLE_MS, MAX_PARKED_RUNS, PARK_LINGER_MS, PARK_TTL_MS } from './warm-park-timing'
import { ColdWritePredictor } from './cold-write-predictor'
import { IdleAutoCompactScheduler, type GateHandOff } from '../compact/idle-auto-compact-scheduler'
import type { AutoCompactHost } from '../compact/idle-auto-compact-scheduler'
import type { PlanLimitStatus } from '../compact/plan-limit-gate'

const wlog = logger('warm-park')

const busy = (run: AgentRun): boolean => !!run.hasBackgroundTasks?.() || !!run.hasPendingTurns?.()

interface ParkedRun {
  run: AgentRun
  fingerprint: string
  timer: ReturnType<typeof setTimeout>
}

interface WarmTrace {
  fingerprint?: string | undefined
  lastWarm?: WarmDescriptor | undefined
  replaced?: { trace?: WarmDescriptor | undefined; persisted?: WarmDescriptor | undefined } | undefined
}

type WarmParkManagerPorts = Pick<Ports, 'sessionStore'>

export interface WarmParkHost {
  isRunning(sessionId: string): boolean
  clearTurnCtx(sessionId: string): void
  notifyWarmth(): void
}

export interface WarmTurnStarter {
  runTurn(sessionId: string, prompt: string, perCall: OptionOverrides): void
}

export class WarmParkManager {
  private parked = new Map<string, ParkedRun>()
  private traces = new Map<string, WarmTrace>()
  private readonly closeAfterCompact = new Set<string>()
  private readonly scheduler: IdleAutoCompactScheduler
  public readonly predictor: ColdWritePredictor
  private starter?: WarmTurnStarter

  constructor(
    private ports: WarmParkManagerPorts,
    private config: TurnConfigResolver,
    private host: WarmParkHost
  ) {
    const turns: AutoCompactHost = { isRunning: (id) => host.isRunning(id), runTurn: (...a) => this.runTurn(...a) }
    this.scheduler = new IdleAutoCompactScheduler(ports, config, turns, {
      isParked: (id) => this.parked.has(id),
      warmAt: (id) => this.traces.get(id)?.lastWarm?.at,
      compactionBurnReason: (id) => this.predictor.compactionBurnReason(id)
    })
    this.predictor = new ColdWritePredictor(ports, config, (id) => this.traces.get(id)?.lastWarm)
  }

  public attachTurnStarter(starter: WarmTurnStarter): void {
    this.starter = starter
  }

  private runTurn(sessionId: string, prompt: string, perCall: OptionOverrides): void {
    if (!this.starter) throw new Error('WarmParkManager used before attachTurnStarter()')
    this.starter.runTurn(sessionId, prompt, perCall)
  }

  public keepsCache(sessionId: string): boolean {
    const session = this.ports.sessionStore.getSession(sessionId)
    return session === undefined || !isCodexSession(session)
  }

  private trace(sessionId: string): WarmTrace {
    let rec = this.traces.get(sessionId)
    if (!rec) {
      rec = {}
      this.traces.set(sessionId, rec)
    }
    return rec
  }

  park(sessionId: string, run: AgentRun): void {
    const existing = this.parked.get(sessionId)
    if (existing) {
      clearTimeout(existing.timer)
      this.parked.delete(sessionId)
    }
    const closing = this.closeAfterCompact.delete(sessionId)
    if (!closing) this.makeRoom()
    const fingerprint = this.traces.get(sessionId)?.fingerprint ?? ''
    wlog.debug(`[${sessionId.slice(0, 8)}] idle → PARK warm run (TTL ${PARK_TTL_MS}ms + ${PARK_LINGER_MS}ms linger, pool ${this.parked.size + 1}/${MAX_PARKED_RUNS})${closing ? ' → closing, compacted for a full pool' : ''}`)
    const timer = this.armEviction(sessionId, closing ? 0 : PARK_TTL_MS + PARK_LINGER_MS)
    const warm = this.traces.get(sessionId)?.lastWarm
    if (!this.settleWarm(sessionId) && warm) this.stampWarm(sessionId, { ...warm, at: Date.now() })
    this.parked.set(sessionId, { run, fingerprint, timer })
    this.scheduler.arm(sessionId)
    this.host.notifyWarmth()
  }

  private makeRoom(): void {
    const idle = [...this.parked].filter(([, p]) => !busy(p.run)).map(([id]) => id)
    const stale = (id: string): boolean => (this.traces.get(id)?.lastWarm?.at ?? 0) <= Date.now() - EVICT_FREE_MIN_IDLE_MS
    for (let excess = this.parked.size + 1 - MAX_PARKED_RUNS; excess > 0 && idle.length; excess--) {
      const free = idle.findIndex((id) => stale(id) && !this.scheduler.hasPendingCompaction(id))
      const victim = idle.splice(Math.max(free, 0), 1)[0]!
      if (free < 0 && this.scheduler.hasPendingCompaction(victim) && this.scheduler.compactNow(victim)) this.closeAfterCompact.add(victim)
      else this.evict(victim)
    }
  }

  public keepAfterCompact(sessionId: string): void {
    this.closeAfterCompact.delete(sessionId)
  }

  public rewarm(sessionId: string): void {
    const parked = this.parked.get(sessionId)
    if (!parked) return
    clearTimeout(parked.timer)
    parked.timer = this.armEviction(sessionId, PARK_TTL_MS + PARK_LINGER_MS)
    const warm = this.traces.get(sessionId)?.lastWarm
    if (warm) this.stampWarm(sessionId, { ...warm, at: Date.now() })
    wlog.debug(`[${sessionId.slice(0, 8)}] parked run answered on its own → warmth restamped`)
    this.scheduler.noteActivity(sessionId)
    this.scheduler.arm(sessionId)
    this.host.notifyWarmth()
  }

  private armEviction(sessionId: string, ms: number): ReturnType<typeof setTimeout> {
    const timer = setTimeout(() => this.expire(sessionId), ms)
    timer.unref?.()
    return timer
  }

  private expire(sessionId: string): void {
    const parked = this.parked.get(sessionId)
    if (!parked) return
    if (!busy(parked.run)) return this.evict(sessionId)
    wlog.debug(`[${sessionId.slice(0, 8)}] TTL up but background work or a turn is live → HOLD parked run`)
    parked.timer = this.armEviction(sessionId, PARK_LINGER_MS)
  }

  reArmAutoCompact(sessionId: string): void {
    if (!this.parked.has(sessionId)) return
    this.scheduler.arm(sessionId)
  }

  reArmAllAutoCompact(): void {
    for (const sessionId of this.parked.keys()) this.scheduler.arm(sessionId)
  }

  public armGateWait(sessionId: string, handOff: GateHandOff): void {
    this.scheduler.armGateWait(sessionId, handOff)
  }

  public cancelGateWait(sessionId: string): void {
    this.scheduler.cancelGateWait(sessionId)
  }

  public noteActivity(sessionId: string): void {
    this.scheduler.noteActivity(sessionId)
  }

  public notePlanLimit(status: PlanLimitStatus, resetsAt?: number): void {
    this.scheduler.notePlanLimit(status, resetsAt)
  }

  tryAdopt(sessionId: string, fingerprint: string, model: string): AgentRun | null {
    const parked = this.parked.get(sessionId)
    if (!parked || !this.keepsCache(sessionId)) return null
    if (parked.fingerprint === fingerprint && parked.run.steering) {
      wlog.info(`[${sessionId.slice(0, 8)}] runTurn → ADOPT parked (fingerprint match), model=${model}`)
      clearTimeout(parked.timer)
      this.scheduler.cancel(sessionId)
      this.parked.delete(sessionId)
      return parked.run
    }
    const reason =
      parked.fingerprint !== fingerprint
        ? fingerprintDiff(parked.fingerprint, fingerprint)
        : 'run not steerable (no steering)'
    wlog.info(`[${sessionId.slice(0, 8)}] runTurn → parked MISS (${reason}) → evict + respawn, model=${model}`)
    this.evict(sessionId)
    return null
  }

  evict(sessionId: string): void {
    const parked = this.parked.get(sessionId)
    if (!parked) return
    wlog.debug(`[${sessionId.slice(0, 8)}] EVICT parked warm run`)
    clearTimeout(parked.timer)
    this.scheduler.cancel(sessionId)
    this.parked.delete(sessionId)
    this.traces.delete(sessionId)
    this.host.clearTurnCtx(sessionId)
    parked.run.close?.()
    this.host.notifyWarmth()
  }

  forget(sessionId: string): void {
    this.evict(sessionId)
    this.traces.delete(sessionId)
    this.scheduler.forget(sessionId)
    this.host.clearTurnCtx(sessionId)
  }

  parkedRun(sessionId: string): AgentRun | undefined {
    return this.parked.get(sessionId)?.run
  }

  parkedRuns(): AgentRun[] {
    return [...this.parked.values()].map((p) => p.run)
  }

  parkedSessionIds(): string[] {
    return [...this.parked.keys()]
  }

  recordFingerprint(sessionId: string, fingerprint: string): void {
    if (!this.keepsCache(sessionId)) return
    this.trace(sessionId).fingerprint = fingerprint
  }

  clearFingerprint(sessionId: string): void {
    const rec = this.traces.get(sessionId)
    if (!rec) return
    delete rec.fingerprint
    if (!rec.lastWarm) this.traces.delete(sessionId)
  }

  stampWarm(sessionId: string, descriptor: WarmDescriptor): void {
    this.trace(sessionId).lastWarm = descriptor
    const session = this.ports.sessionStore.getSession(sessionId)
    if (session) {
      session.lastWarm = { ...descriptor, schemaVersion: SCHEMA_VERSION }
      this.ports.sessionStore.upsertSession(session)
    }
  }

  public beginWarm(sessionId: string, descriptor: WarmDescriptor): void {
    if (!this.keepsCache(sessionId)) return
    const t = this.trace(sessionId)
    t.replaced ??= { trace: t.lastWarm, persisted: this.ports.sessionStore.getSession(sessionId)?.lastWarm }
    this.stampWarm(sessionId, descriptor)
  }

  public confirmWarm(sessionId: string): void {
    const t = this.traces.get(sessionId)
    if (t) delete t.replaced
  }

  public settleWarm(sessionId: string): boolean {
    const t = this.traces.get(sessionId)
    const replaced = t?.replaced
    if (!t || !replaced) return false
    delete t.replaced
    if (replaced.trace) t.lastWarm = replaced.trace
    else delete t.lastWarm
    const session = this.ports.sessionStore.getSession(sessionId)
    if (session) {
      if (replaced.persisted) session.lastWarm = replaced.persisted
      else delete session.lastWarm
      this.ports.sessionStore.upsertSession(session)
    }
    wlog.debug(`[${sessionId.slice(0, 8)}] warmth restored — the API never answered this turn`)
    return true
  }

  consumeAutoInitiator(sessionId: string): 'auto-ttl' | 'auto-fill' | undefined {
    return this.scheduler.consumeAutoInitiator(sessionId)
  }

  dispose(): void {
    for (const p of this.parked.values()) {
      clearTimeout(p.timer)
      p.run.kill()
    }
    this.parked.clear()
    this.scheduler.dispose()
  }
}
