// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Query } from '@anthropic-ai/claude-agent-sdk'
import type { AsideQuestion } from '@shared/protocol'
import { asideSideQuestion, cleanAside, type SideQuestion } from '../../prompts/aside'
import type { AsideAnswer, AsideBusy } from '../types'
import { logger } from '../../platform/logger'

const tlog = logger('agent/turn')

const BUSY_CODE = 'side_question_busy'

interface SideQuestionHandle {
  askSideQuestion?(
    q: string,
    opts: { history: SideQuestion['history']; signal: AbortSignal }
  ): Promise<{ response: string; synthetic: boolean } | null>
  usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET?(opts: { skipBehaviors: boolean }): Promise<{
    session: { model_usage: Record<string, AsideUsageSlice> }
  }>
}

export interface AsideResponderDeps {
  sessionId: string
  getHandle: () => Query | undefined
  isBusy: () => boolean
  busyRetry?: { everyMs: number; maxMs: number } | undefined
}

const BUSY_RETRY = { everyMs: 500, maxMs: 60_000 }

export class AsideResponder {
  public constructor(private readonly deps: AsideResponderDeps) {}

  public async ask(ask: AsideQuestion, signal: AbortSignal): Promise<AsideAnswer | AsideBusy | null> {
    const { everyMs, maxMs } = this.deps.busyRetry ?? BUSY_RETRY
    const deadline = Date.now() + maxMs
    for (;;) {
      const answer = await this.askOnce(ask, signal)
      if (!answer || !('busy' in answer) || Date.now() >= deadline) return answer
      await new Promise((r) => setTimeout(r, everyMs))
      if (signal.aborted) return null
    }
  }

  private async askOnce(ask: AsideQuestion, signal: AbortSignal): Promise<AsideAnswer | AsideBusy | null> {
    const h = this.deps.getHandle() as unknown as SideQuestionHandle | undefined
    if (!h) return null
    if (!h.askSideQuestion) {
      tlog.error(`[${this.deps.sessionId.slice(0, 8)}] SDK handle has no askSideQuestion — asides are down`)
      return null
    }
    const { question, history } = asideSideQuestion(ask, 'native')
    try {
      const t0 = Date.now()
      const before = await this.usageSnapshot(h)
      const r = await h.askSideQuestion(question, { history, signal })
      const text = r?.response ? cleanAside(r.response) : null
      if (!text) return null
      const after = before ? await this.usageSnapshot(h) : null
      tlog.info(`[${this.deps.sessionId.slice(0, 8)}] /btw side-question answered in-process (warm) in ${Date.now() - t0} ms`)
      return { text, tokens: before && after ? asideColdWriteTokens(before, after) : 0 }
    } catch (e) {
      if (signal.aborted) return null
      if ((e as { errorCode?: unknown } | null)?.errorCode === BUSY_CODE) return { busy: true }
      tlog.warn(
        `[${this.deps.sessionId.slice(0, 8)}] askSideQuestion failed: ${e instanceof Error ? e.message : String(e)}`
      )
      return null
    }
  }

  private async usageSnapshot(h: SideQuestionHandle): Promise<Record<string, AsideUsageSlice> | null> {
    if (this.deps.isBusy()) return null
    const getUsage = h.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET
    if (!getUsage) return null
    try {
      return (await getUsage.call(h, { skipBehaviors: true })).session.model_usage
    } catch {
      return null
    }
  }
}

export interface AsideUsageSlice {
  cacheCreationInputTokens: number
}

export function asideColdWriteTokens(
  before: Record<string, AsideUsageSlice>,
  after: Record<string, AsideUsageSlice>
): number {
  let total = 0
  for (const [model, a] of Object.entries(after)) {
    const b = before[model]
    total += Math.max(0, a.cacheCreationInputTokens - (b?.cacheCreationInputTokens ?? 0))
  }
  return total
}
