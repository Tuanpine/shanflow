// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PlanUsage } from '@shared/protocol'
import { compactFirePoint } from '@shared/protocol'
import { contextFill, type ContextFill } from '@shared/context-fill'
import type { StartTurnParams } from '../types'
import type { ModelUsageEntry } from '../../transcript'
import type { AssistantUsage } from './usage'

const PRECISE_READ_FRACTION = 0.75

export interface ContextUsageLite {
  totalTokens?: number
  maxTokens?: number
  percentage?: number
  autoCompactThreshold?: number
}

export interface ContextMeterDeps {
  emit: StartTurnParams['emit']
  sessionId: string
  log: (msg: string) => void
  getContextUsage: () => Promise<ContextUsageLite | undefined>
  getPlanUsage: () => Promise<PlanUsage | null>
  isStale?: () => boolean
  onAutoCompactAt?: ((threshold: number) => void) | undefined
}

function widestEntry(modelUsage: Record<string, ModelUsageEntry>): ModelUsageEntry | undefined {
  let best: ModelUsageEntry | undefined
  for (const m of Object.values(modelUsage))
    if (!best || (m?.contextWindow ?? 0) >= (best.contextWindow ?? 0)) best = m
  return best
}

export class ContextMeter {
  private lastContextTokens = 0
  private lastContextWindow = 0
  private lastAutoCompactAt = 0
  private compacted: { post: number; pre?: number; size?: number } | undefined
  private committedTokens = 0
  private curMsgTokens = 0
  private lastTopLevelModel: string | undefined

  constructor(private readonly deps: ContextMeterDeps) {}

  onTopLevelAssistant(au: AssistantUsage, model?: string): void {
    this.lastContextTokens =
      (au.input_tokens ?? 0) + (au.cache_read_input_tokens ?? 0) + (au.cache_creation_input_tokens ?? 0)
    if (model && this.lastTopLevelModel && model !== this.lastTopLevelModel) this.lastContextWindow = 0
    if (model) this.lastTopLevelModel = model
    this.compacted = undefined
  }

  public emitLiveContext(): void {
    if (this.deps.isStale?.()) return
    if (this.lastContextTokens <= 0) return
    this.deps.emit({
      type: 'usage',
      sessionId: this.deps.sessionId,
      ...contextFill(this.lastContextTokens, this.lastContextWindow)
    })
  }

  private compactPoint(): number {
    return compactFirePoint(this.lastContextWindow, 0, this.lastAutoCompactAt)
  }

  public preciseReadDue(contextTokens: number): boolean {
    return contextTokens >= PRECISE_READ_FRACTION * this.compactPoint()
  }

  public newGeneration(): void {
    this.committedTokens = 0
    this.curMsgTokens = 0
  }

  onCompactBoundary(post: number | undefined, pre: number | undefined): void {
    if (typeof post === 'number' && post > 0) this.compacted = { post, ...(pre ? { pre } : {}) }
  }

  private settleCompaction(read: number | undefined): number | undefined {
    const c = this.compacted
    if (!c) return read
    if (read !== undefined && (c.pre === undefined || read < c.pre)) c.size = read
    else c.size ??= c.post
    return c.size
  }

  resultContext(modelUsage: Record<string, ModelUsageEntry>): ContextFill {
    const entry =
      (this.lastTopLevelModel ? modelUsage[this.lastTopLevelModel] : undefined) ?? widestEntry(modelUsage)
    const contextWindow = entry?.contextWindow ?? 0
    const cumulativeTokens = entry
      ? (entry.inputTokens ?? 0) + (entry.cacheReadInputTokens ?? 0) + (entry.cacheCreationInputTokens ?? 0)
      : 0
    const contextTokens = this.compacted ? (this.compacted.size ?? 0) : this.lastContextTokens || cumulativeTokens
    if (contextWindow > 0) this.lastContextWindow = contextWindow
    return contextFill(contextTokens, contextWindow)
  }

  commitMessage(newOutputTokens: number): void {
    this.committedTokens += this.curMsgTokens
    this.curMsgTokens = newOutputTokens
  }

  setCurMsgTokens(n: number): void {
    this.curMsgTokens = n
  }

  outputTokens(): number {
    return this.committedTokens + this.curMsgTokens
  }

  ranModel(): string | undefined {
    return this.lastTopLevelModel
  }

  public async emitPlanUsage(): Promise<void> {
    try {
      const plan = await this.deps.getPlanUsage()
      if (this.deps.isStale?.()) return
      if (!plan) return
      this.deps.log(`plan 5h=${plan.fiveHour?.utilization ?? '-'}% 7d=${plan.sevenDay?.utilization ?? '-'}%`)
      this.deps.emit({ type: 'plan.usage', usage: plan })
    } catch {   }
  }

  async emitContextUsage(): Promise<number | undefined> {
    const u = await this.deps.getContextUsage().catch(() => undefined)
    if (this.deps.isStale?.()) return undefined
    const read = u && typeof u.totalTokens === 'number' ? u.totalTokens : undefined
    const threshold = u && read !== undefined ? this.noteRead(u, read) : undefined
    const total = this.settleCompaction(read)
    if (total === undefined) return undefined
    this.deps.emit({
      type: 'usage',
      sessionId: this.deps.sessionId,
      ...contextFill(total, this.lastContextWindow),
      ...(threshold !== undefined ? { autoCompactAt: threshold } : {})
    })
    return total
  }

  private noteRead(u: ContextUsageLite, total: number): number | undefined {
    this.deps.log(
      `getContextUsage total=${total} maxTokens=${u.maxTokens} pct=${u.percentage}` +
        ('autoCompactThreshold' in u ? ` threshold=${u.autoCompactThreshold}` : '')
    )
    const threshold = u.autoCompactThreshold
    if (typeof threshold !== 'number' || threshold <= 0) return undefined
    this.lastAutoCompactAt = threshold
    this.deps.onAutoCompactAt?.(threshold)
    return threshold
  }
}
