// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { agyConversationId } from '@shared/antigravity'
import type { HistoryPage, UsageSnapshot } from '@shared/protocol'
import type { AnsweredQuestionEntry, ExternalTranscripts, ForkFate, HistoryReadOpts, RewindFate } from '../../ports'
import type { HistoryCache } from '../history-cache'
import { mediaCopier } from '../images'
import type { PromptLedgers } from '../ledger'
import { historyFromSteps } from '../replay'
import type { TurnRecords } from '../turn-records'
import { deleteConversation, type AcpHandoffs } from './handoff'
import type { AcpRecordStore } from './record'
import type { StepFinal } from '../step-types'

export interface AcpTranscriptDeps {
  cache: HistoryCache
  record: AcpRecordStore
  ledgers: PromptLedgers
  records: TurnRecords
  saveDir(): string
  answeredQuestions?: ((agentSessionId: string) => AnsweredQuestionEntry[]) | undefined
  running(cid: string): boolean
  handoffs?: (() => AcpHandoffs) | undefined
}

export class AcpTranscripts implements ExternalTranscripts {
  public readonly forkBefore?: (agentSessionId: string, anchor: string | undefined) => Promise<ForkFate>
  public readonly rewindBefore?: (agentSessionId: string, anchor: string) => Promise<RewindFate>

  public constructor(private readonly deps: AcpTranscriptDeps) {
    const handoffs = deps.handoffs
    if (!handoffs) return
    this.forkBefore = (id, anchor) => handoffs().forkBefore(id, anchor)
    this.rewindBefore = (id, anchor) => handoffs().rewindBefore(id, anchor)
  }

  public steps(cid: string): StepFinal[] {
    const cached = this.deps.cache.get(cid)
    if (cached) return cached
    const { steps } = this.deps.record.load(cid)
    this.deps.cache.seed(cid, steps)
    return steps
  }

  public async getHistory(agentSessionId: string, _opts: HistoryReadOpts = {}): Promise<HistoryPage> {
    const cid = agyConversationId(agentSessionId)
    const ledger = this.deps.ledgers.of(cid)
    const entries = ledger.entries().map((e) => (e.images?.length ? { ...e, images: ledger.imageUrls(e) } : e))
    const items = historyFromSteps(this.steps(cid), {
      cwd: ledger.cwd(),
      entries,
      records: this.deps.records.read(cid),
      answered: this.deps.answeredQuestions?.(agentSessionId) ?? [],
      ...(this.deps.running(cid) ? { running: true as const } : {}),
      media: mediaCopier(this.deps.saveDir, () => cid)
    })
    return { items }
  }

  public async latestUsage(agentSessionId: string): Promise<UsageSnapshot | null> {
    return this.deps.records.latestUsage(agyConversationId(agentSessionId))
  }

  public async rename(): Promise<void> {}

  public async archive(): Promise<void> {}

  public async unarchive(): Promise<void> {}

  public async delete(agentSessionId: string): Promise<boolean> {
    const cid = agyConversationId(agentSessionId)
    for (const id of [cid, ...this.deps.ledgers.of(cid).earlier()]) deleteConversation(this.deps, id)
    return true
  }
}
