// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AgentEngine,
  UsageCaps,
  UsageFilters,
  UsageProjectRollup,
  UsageRhythm,
  UsageSessionRow,
  UsageStats
} from '@shared/protocol'
import type { SessionRecord } from './context-stats'
import { localHour, type LocalHourCache } from './local-time'
import { yieldToEventLoop } from './transcript-facts'
import { buildByDay, buildByHour, buildByModel, inScope, type TurnScope } from './usage-buckets'
import { buildByType } from './usage-by-type'
import { CostTally } from './usage-cost'
import { buildGuardrails } from './usage-guardrails'
import { collectEngineRecords, TRANSCRIPT_CAPS, type CapsByEngine, type UsageSources } from './usage-sources'
import type { ProjectStore, SessionStore } from '../ports'

export { dayKey } from './local-time'

function windowCutoff(window: UsageFilters['window']): number {
  const days = window === '1d' ? 1 : window === '7d' ? 7 : window === '30d' ? 30 : 0
  if (days === 0) return 0
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - (days - 1))
  return d.getTime()
}

function buildRhythm(records: SessionRecord[], cache: LocalHourCache): UsageRhythm {
  const promptsByDay: Record<string, number> = {}
  const promptHours = new Array<number>(24).fill(0)
  for (const rec of records) {
    for (const at of rec.promptsAt) {
      const info = localHour(cache, at)
      promptsByDay[info.day] = (promptsByDay[info.day] ?? 0) + 1
      promptHours[info.hour] = (promptHours[info.hour] ?? 0) + 1
    }
  }
  return { promptsByDay, promptHours }
}

function coldWritesIn(records: SessionRecord[], cutoff: number): { count: number; tokens: number } {
  let count = 0
  let tokens = 0
  for (const rec of records) {
    if (!rec.lastBurn) continue
    if ((rec.lastBurn.at ?? 0) < cutoff) continue
    count++
    tokens += rec.lastBurn.tokens
  }
  return { count, tokens }
}

function promptsIn(rec: SessionRecord, cutoff: number): number {
  let n = 0
  for (const at of rec.promptsAt) if (at >= cutoff) n++
  return n
}

interface SessionUsage {
  tokens: number
  cacheReadInputTokens: number
  totalInputTokens: number
  compactions: number
  lastActiveAt: number
  cost: CostTally
}

function sessionUsage(rec: SessionRecord, scope: TurnScope): SessionUsage | null {
  let tokens = 0
  let cacheReadInputTokens = 0
  let totalInputTokens = 0
  let lastActiveAt = 0
  const cost = new CostTally()
  for (const t of rec.tokenTurns) {
    if (!inScope(t, scope)) continue
    tokens += t.tokens
    cacheReadInputTokens += t.cacheRead
    totalInputTokens += t.inputTotal
    cost.add(t)
    if (t.at > lastActiveAt) lastActiveAt = t.at
  }
  if (tokens === 0) return null

  let compactions = 0
  for (const c of rec.cycles) {
    if (c.closedAt === null || c.closedAt < scope.cutoff) continue
    if (scope.model && c.model !== scope.model) continue
    compactions++
  }
  return { tokens, cacheReadInputTokens, totalInputTokens, compactions, lastActiveAt: lastActiveAt || rec.lastAssistantAt, cost }
}

function sessionRow(rec: SessionRecord, u: SessionUsage): UsageSessionRow {
  return {
    engine: rec.engine,
    sessionId: rec.sessionId,
    agentSessionId: rec.agentSessionId,
    title: rec.title,
    archived: rec.archived,
    tokens: u.tokens,
    cacheReadInputTokens: u.cacheReadInputTokens,
    totalInputTokens: u.totalInputTokens,
    compactions: u.compactions,
    lastModel: rec.currentModel,
    lastActiveAt: u.lastActiveAt,
    cost: u.cost.cost()
  }
}

interface ProjectBucket {
  name: string
  turns: number
  rows: UsageSessionRow[]
  cost: CostTally
}

function projectBuckets(records: SessionRecord[], scope: TurnScope): Map<string, ProjectBucket> {
  const byId = new Map<string, ProjectBucket>()
  for (const rec of records) {
    const u = sessionUsage(rec, scope)
    if (!u) continue
    const bucket = byId.get(rec.projectId) ?? { name: rec.projectName, turns: 0, rows: [], cost: new CostTally() }
    bucket.turns += promptsIn(rec, scope.cutoff)
    bucket.rows.push(sessionRow(rec, u))
    bucket.cost.merge(u.cost)
    byId.set(rec.projectId, bucket)
  }
  return byId
}

function projectRollup(projectId: string, bucket: ProjectBucket, totalTokens: number): UsageProjectRollup {
  bucket.rows.sort((a, b) => b.tokens - a.tokens)
  const tokens = bucket.rows.reduce((s, r) => s + r.tokens, 0)
  return {
    projectId,
    projectName: bucket.name,
    tokens,
    share: totalTokens > 0 ? tokens / totalTokens : 0,
    cacheReadInputTokens: bucket.rows.reduce((s, r) => s + r.cacheReadInputTokens, 0),
    totalInputTokens: bucket.rows.reduce((s, r) => s + r.totalInputTokens, 0),
    sessions: bucket.rows.length,
    sessionsActive: bucket.rows.filter((r) => !r.archived).length,
    turns: bucket.turns,
    compactions: bucket.rows.reduce((s, r) => s + r.compactions, 0),
    cost: bucket.cost.cost(),
    rows: bucket.rows
  }
}

function anyCaps(capsByEngine: CapsByEngine): UsageCaps {
  const all = Object.values(capsByEngine)
  return {
    cacheReads: all.some((c) => c.cacheReads),
    coldWrites: all.some((c) => c.coldWrites),
    compactions: all.some((c) => c.compactions),
    planCard: all.some((c) => c.planCard)
  }
}

export async function aggregateUsage(
  records: SessionRecord[],
  filters: UsageFilters = {},
  capsByEngine: CapsByEngine = { claude: TRANSCRIPT_CAPS }
): Promise<UsageStats> {
  const scope: TurnScope = { cutoff: windowCutoff(filters.window), model: filters.model ?? null }
  const caps = anyCaps(capsByEngine)

  const modelSet = new Set<string>()
  for (const r of records) {
    for (const t of r.tokenTurns) if (t.model) modelSet.add(t.model)
    if (r.currentModel) modelSet.add(r.currentModel)
  }
  await yieldToEventLoop()

  const buckets = projectBuckets(records, scope)
  let totalTokens = 0
  for (const bucket of buckets.values()) for (const r of bucket.rows) totalTokens += r.tokens
  const byProject = [...buckets].map(([id, bucket]) => projectRollup(id, bucket, totalTokens)).sort((a, b) => b.tokens - a.tokens)
  const cost = [...buckets.values()].reduce((sum, b) => sum.merge(b.cost), new CostTally())
  await yieldToEventLoop()

  const hourCache: LocalHourCache = new Map()
  const byDay = buildByDay(records, scope, hourCache)
  const byHour = filters.window === '1d' ? buildByHour(records, scope, hourCache) : []
  await yieldToEventLoop()
  const byModel = buildByModel(records, scope)
  await yieldToEventLoop()
  const byType = buildByType(records, scope)
  await yieldToEventLoop()
  const rhythm = buildRhythm(records, hourCache)

  return {
    generatedAt: Date.now(),
    totalTokens,
    cacheReadInputTokens: byProject.reduce((s, p) => s + p.cacheReadInputTokens, 0),
    totalInputTokens: byProject.reduce((s, p) => s + p.totalInputTokens, 0),
    projectCount: byProject.length,
    sessionCount: byProject.reduce((s, p) => s + p.sessions, 0),
    turns: byProject.reduce((s, p) => s + p.turns, 0),
    compactionTotal: byProject.reduce((s, p) => s + p.compactions, 0),
    models: [...modelSet].sort(),
    byProject,
    byDay,
    byHour,
    byModel,
    byType,
    guardrails: caps.compactions ? buildGuardrails(records, scope) : null,
    coldWrites: coldWritesIn(records, scope.cutoff),
    rhythm,
    cost: cost.cost(),
    engine: filters.engine ?? 'claude',
    engines: Object.keys(capsByEngine) as AgentEngine[],
    caps,
    capsByEngine
  }
}

export async function getUsageStats(
  sessionStore: Pick<SessionStore, 'listAllSessions'>,
  projectStore: Pick<ProjectStore, 'listProjects'>,
  filters: UsageFilters = {},
  sources: UsageSources = {}
): Promise<UsageStats> {
  const { records, capsByEngine } = await collectEngineRecords(
    [sessionStore, projectStore],
    filters.engine ?? 'claude',
    sources,
    filters.includeArchived !== false
  )
  return aggregateUsage(records, filters, capsByEngine)
}
