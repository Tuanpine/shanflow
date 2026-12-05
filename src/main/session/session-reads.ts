// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem, HistoryPage, Session, SubAgentMeta, TimelineGloss, UsageSnapshot } from '@shared/protocol'
import { sessionRoot } from '@shared/protocol'
import type { Awaitable, HistoryReadOpts, Ports } from '../ports'
import { mergeNestRecords } from './lineage/nest-records-merge'
import type { AsyncQuestions } from './gates/async-questions'
import type { CrossAgents } from './cross-agent/cross-agents'

type SessionReadsPorts = Pick<Ports, 'transcripts' | 'timeline' | 'subagents' | 'nestRecords'>

export class SessionReads {
  constructor(
    private readonly ports: SessionReadsPorts,
    private readonly requireSession: (sessionId: string) => Session,
    private readonly asyncQuestions: Pick<AsyncQuestions, 'seed'>,
    private readonly crossAgents?: Pick<CrossAgents, 'runsOf' | 'effortOf'>
  ) {}

  async getHistory(sessionId: string, opts?: HistoryReadOpts): Promise<HistoryPage> {
    const session = this.requireSession(sessionId)
    const records = this.ports.nestRecords?.list(sessionId) ?? []
    if (!session.agentSessionId) return { items: mergeNestRecords([], records, false) }
    const page = await this.ports.transcripts.getHistory(sessionRoot(session), session.agentSessionId, opts)
    this.asyncQuestions.seed(sessionId, page.items)
    const truncated = !!page.truncatedBytes || !!page.droppedItems
    return { ...page, items: mergeNestRecords(this.attachGlosses(session.projectId, page.items), records, truncated) }
  }

  private attachGlosses(projectId: string, items: HistoryItem[]): HistoryItem[] {
    if (!items.some((it) => it.kind === 'user' && it.checkpointUuid)) return items
    const byUuid = new Map<string, TimelineGloss>()
    for (const rec of this.ports.timeline.list(projectId)) {
      if (!rec.checkpointUuid) continue
      const g = this.ports.timeline.gloss(projectId, rec.pointId)
      if (g.state === 'ready') byUuid.set(rec.checkpointUuid, g)
    }
    for (const it of items) {
      if (it.kind === 'user' && it.checkpointUuid) {
        const g = byUuid.get(it.checkpointUuid)
        if (g) it.gloss = g
      }
    }
    return items
  }

  async getSubAgentRuns(sessionId: string): Promise<Record<string, HistoryItem[]>> {
    const session = this.requireSession(sessionId)
    const cross = this.crossAgents?.runsOf(sessionId) ?? {}
    if (!session.agentSessionId) return cross
    return { ...(await this.ports.subagents.getRuns(session.agentSessionId)), ...cross }
  }

  public getWorkflowAgentHistory(sessionId: string, agentId: string): HistoryItem[] {
    const session = this.requireSession(sessionId)
    if (!session.agentSessionId) return []
    return this.ports.transcripts.getWorkflowAgentHistory(sessionRoot(session), session.agentSessionId, agentId)
  }

  public getSubAgentEffort(sessionId: string, agentId: string): string | undefined {
    const cross = this.crossAgents?.effortOf(agentId)
    if (cross) return cross
    const session = this.requireSession(sessionId)
    if (!session.agentSessionId) return undefined
    return this.ports.transcripts.subAgentEffort(sessionRoot(session), session.agentSessionId, agentId)
  }

  getSubAgentMeta(sessionId: string): Awaitable<Record<string, SubAgentMeta>> {
    const session = this.requireSession(sessionId)
    if (!session.agentSessionId) return {}
    return this.ports.subagents.getMeta(session.agentSessionId)
  }

  async getUsage(sessionId: string): Promise<UsageSnapshot | null> {
    const session = this.requireSession(sessionId)
    if (!session.agentSessionId) return null
    const u = await this.ports.transcripts.latestUsage(sessionRoot(session), session.agentSessionId)
    if (u && session.lastModelWindow) u.contextWindow = session.lastModelWindow
    return u
  }

  repairSession(sessionId: string): number {
    const session = this.requireSession(sessionId)
    if (!session.agentSessionId) return 0
    return this.ports.transcripts.repairTranscript(sessionRoot(session), session.agentSessionId)
  }
}
