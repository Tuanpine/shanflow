// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { codexAgentSessionId, codexModelId } from '@shared/codex'
import type { AgentEvent, ModelReroute, PlanStep, ReplayedWork } from '@shared/protocol'
import { contextFill, type ContextFill } from '@shared/context-fill'
import type { TurnSpend, TurnUsageMeterPort, TurnWorkRecord, TurnWorkStore } from './m3-seams'
import type { ModelReroutedNotification } from './server/protocol/v2/ModelReroutedNotification'
import type { ThreadTokenUsage } from './server/protocol/v2/ThreadTokenUsage'
import type { Turn } from './server/protocol/v2/Turn'
import { workStamp } from './turn-work'

export interface MeterIds {
  sessionId: string
  turnId: string
}

export interface UsageTotals {
  get(sessionId: string): number | undefined
  set(sessionId: string, total: number): void
}

export interface MeterDeps {
  sentModel: () => string | undefined
  work?: TurnWorkStore | undefined
  totals?: UsageTotals | undefined
}

type UsageEvent = Extract<AgentEvent, { type: 'usage' }>

interface Reroute {
  from: string
  to: string
  reason: ModelReroute['reason']
}

export class TurnUsageMeter implements TurnUsageMeterPort {
  private outputTokens = 0
  private readonly spend: TurnSpend = { input: 0, cachedInput: 0, output: 0 }
  private lastTotal: number | undefined
  private ranModel: string | undefined
  private reroute: Reroute | undefined
  private lastFill: ContextFill | undefined
  private isRanModelStamped = false
  private plan: { steps: PlanStep[]; after: string | undefined } | undefined

  public constructor(
    private readonly ids: MeterIds,
    private readonly deps: MeterDeps
  ) {}

  public update(usage: ThreadTokenUsage, reasoningShown: boolean): AgentEvent[] {
    const { last } = usage
    const { sessionId, turnId } = this.ids
    const spent = this.movesTotal(usage.total.totalTokens)
    this.lastFill = fillOf(usage)
    const fill: AgentEvent = {
      type: 'usage',
      sessionId,
      ...this.lastFill,
      tokens: usage.total.totalTokens,
      ...this.takeRanModel()
    }
    if (!spent) return [fill]
    this.outputTokens += last.outputTokens
    this.spend.input += last.inputTokens
    this.spend.cachedInput += last.cachedInputTokens
    this.spend.output += last.outputTokens
    const events: AgentEvent[] = [fill, { type: 'tokens', sessionId, turnId, tokens: this.outputTokens }]
    if (reasoningShown && last.reasoningOutputTokens > 0)
      events.push({ type: 'thinking.tokens', sessionId, turnId, tokens: last.reasoningOutputTokens })
    return events
  }

  public seed(usage: ThreadTokenUsage, threadId: string): AgentEvent[] {
    if (Object.keys(this.deps.work?.read(codexAgentSessionId(threadId)) ?? {}).length > 0) return []
    this.lastTotal = usage.total.totalTokens
    this.deps.totals?.set(this.ids.sessionId, this.lastTotal)
    return this.update(usage, false)
  }

  public rerouted(n: ModelReroutedNotification): AgentEvent[] {
    const reroute: Reroute = { from: n.fromModel, to: n.toModel, reason: rerouteReason(n) }
    if (isSameReroute(this.reroute, reroute)) return []
    this.reroute = reroute
    this.ranModel = reroute.to
    this.isRanModelStamped = true
    return [
      {
        type: 'usage',
        sessionId: this.ids.sessionId,
        ranModel: codexModelId(reroute.to),
        rerouted: { from: codexModelId(reroute.from), reason: reroute.reason }
      }
    ]
  }

  public planned(steps: PlanStep[], after: string | undefined, at: { threadId: string; turnId: string }): void {
    this.plan = { steps, after: this.plan ? this.plan.after : after }
    const rec = { codexTurnId: at.turnId, tokens: 0, plan: steps, planAfter: this.plan.after }
    this.deps.work?.planned?.(codexAgentSessionId(at.threadId), rec)
  }

  public turnEnded(turn: Turn, threadId: string | undefined): ReplayedWork | undefined {
    if (turn.status === 'inProgress' || threadId === undefined) return undefined
    const rec: TurnWorkRecord = {
      codexTurnId: turn.id,
      tokens: this.outputTokens,
      model: this.model(),
      reroutedFrom: this.reroute?.from,
      reroutedReason: this.reroute?.reason,
      contextTokens: this.lastFill?.contextTokens,
      contextWindow: this.lastFill?.contextWindow,
      threadTokens: this.lastTotal,
      at: Date.now(),
      sessionId: this.ids.sessionId,
      spend: { ...this.spend },
      ...(turn.status !== 'completed' && { status: turn.status }),
      ...(this.plan && { plan: this.plan.steps, planAfter: this.plan.after })
    }
    this.deps.work?.record(codexAgentSessionId(threadId), rec)
    return workStamp({ [turn.id]: rec }, [turn])
  }

  private movesTotal(total: number): boolean {
    const { sessionId } = this.ids
    const previous = this.lastTotal ?? this.deps.totals?.get(sessionId)
    this.lastTotal = total
    this.deps.totals?.set(sessionId, total)
    return total !== previous
  }

  private takeRanModel(): Pick<UsageEvent, 'ranModel'> {
    const model = this.isRanModelStamped ? undefined : this.model()
    if (model === undefined) return {}
    this.isRanModelStamped = true
    return { ranModel: codexModelId(model) }
  }

  private model(): string | undefined {
    this.ranModel ??= this.deps.sentModel()
    return this.ranModel
  }
}

function fillOf({ last, modelContextWindow }: ThreadTokenUsage): ContextFill {
  return contextFill(last.totalTokens, modelContextWindow ?? 0)
}

function rerouteReason(n: ModelReroutedNotification): ModelReroute['reason'] {
  return n.reason === 'highRiskCyberActivity' ? 'safety' : 'other'
}

function isSameReroute(a: Reroute | undefined, b: Reroute): boolean {
  return a?.from === b.from && a.to === b.to && a.reason === b.reason
}
