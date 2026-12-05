// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  type AgentEngine,
  type ContextFilters,
  type ContextStatGroup,
  type ContextProjectStats,
  type ContextSessionRow,
  type ContextStats,
  type CyclesStat,
  type LastBurn,
  type Project,
  type Session,
  type Spread,
  type UsageType,
  sessionRoot
} from '@shared/protocol'
import { yieldToEventLoop, type SessionFacts } from './transcript-facts'
import { prefetchFacts, projectTranscripts, sessionFacts, type SessionTranscripts } from './session-transcripts'
import { timeSlicer } from './time-slice'
import { sessionType } from './usage-by-type'
import type { ProjectStore, SessionStore } from '../ports'

export { segmentTranscript, type SessionFacts, type TokenTurn } from './transcript-facts'

export interface SessionRecord extends SessionFacts {
  engine: AgentEngine
  type: UsageType
  sessionId: string | null
  agentSessionId: string
  title: string
  archived: boolean
  projectId: string
  projectName: string
  lastBurn?: LastBurn | undefined
}

export function quantile(sorted: number[], q: number): number {
  const n = sorted.length
  if (n === 0) return 0
  if (n === 1) return sorted[0] ?? 0
  const h = (n - 1) * q
  const lo = Math.floor(h)
  if (lo >= n - 1) return sorted[n - 1] ?? 0
  const a = sorted[lo] ?? 0
  const b = sorted[lo + 1] ?? 0
  return a + (h - lo) * (b - a)
}

export function cyclesStat(counts: number[]): CyclesStat | null {
  const n = counts.length
  if (n === 0) return null
  const sorted = [...counts].sort((a, b) => a - b)
  const mean = sorted.reduce((s, x) => s + x, 0) / n
  const median = quantile(sorted, 0.5)
  const spread: Spread =
    n >= 4
      ? { kind: 'iqr', p25: quantile(sorted, 0.25), p75: quantile(sorted, 0.75) }
      : { kind: 'range', min: sorted[0] ?? 0, max: sorted[n - 1] ?? 0 }
  return { count: n, n, meanPrompts: mean, medianPrompts: median, spread }
}

function computeGroup(records: SessionRecord[], cutoff: number, model: string | null): ContextStatGroup {
  let sessions = 0
  let sessionsCompacted = 0
  let totalBoundaries = 0
  const m1: number[] = []
  const m2: number[] = []

  for (const rec of records) {
    const cycles = rec.cycles
    const active = rec.lastAssistantAt >= cutoff
    const inPop = model ? active && cycles.some((c) => c.model === model) : active
    if (!inPop) continue
    sessions++

    let compacted = 0
    for (let k = 0; k < cycles.length; k++) {
      const c = cycles[k]
      if (!c) continue
      if (c.closedAt === null || c.closedAt < cutoff) continue
      if (model && c.model !== model) continue
      compacted++
      if (k === 0) m1.push(c.prompts)
      else m2.push(c.prompts)
    }
    totalBoundaries += compacted
    if (compacted > 0) sessionsCompacted++
  }

  return {
    sessions,
    sessionsCompacted,
    promptsToFirstCompaction: cyclesStat(m1),
    promptsPerCycle: cyclesStat(m2),
    compactionsPerSession: { total: totalBoundaries, mean: sessions ? totalBoundaries / sessions : 0 }
  }
}

function toSessionRow(r: SessionRecord): ContextSessionRow {
  const closed = r.cycles.filter((c) => c.closedAt !== null)
  const compactions = closed.length
  const c0 = r.cycles[0]
  const warm = r.cycles.slice(1).filter((c) => c.closedAt !== null).map((c) => c.prompts)
  const meanPerCycle = warm.length ? warm.reduce((s, x) => s + x, 0) / warm.length : null
  return {
    sessionId: r.sessionId,
    agentSessionId: r.agentSessionId,
    title: r.title,
    archived: r.archived,
    compactions,
    promptsToFirstCompaction: compactions > 0 ? (c0?.prompts ?? null) : null,
    meanPromptsPerCycle: meanPerCycle,
    lastModel: r.currentModel
  }
}

function windowCutoff(window: ContextFilters['window']): number {
  const now = Date.now()
  if (window === '1d') return now - 1 * 86_400_000
  if (window === '3d') return now - 3 * 86_400_000
  if (window === '7d') return now - 7 * 86_400_000
  if (window === '30d') return now - 30 * 86_400_000
  return 0
}

export async function aggregate(records: SessionRecord[], filters: ContextFilters = {}): Promise<ContextStats> {
  const cutoff = windowCutoff(filters.window)
  const modelFilter = filters.model ?? null

  const global = computeGroup(records, cutoff, modelFilter)
  await yieldToEventLoop()

  const models = new Set<string>()
  for (const r of records) {
    for (const c of r.cycles) if (c.model) models.add(c.model)
    if (r.currentModel) models.add(r.currentModel)
  }
  const byModel: Record<string, ContextStatGroup> = {}
  for (const m of [...models].sort()) {
    byModel[m] = computeGroup(records, cutoff, m)
    await yieldToEventLoop()
  }

  const byProject: ContextProjectStats[] = []
  const projectIds = [...new Set(records.map((r) => r.projectId))]
  for (const pid of projectIds) {
    const recs = records.filter((r) => r.projectId === pid)
    const first = recs[0]
    if (!first) continue
    byProject.push({
      projectId: pid,
      projectName: first.projectName,
      stats: computeGroup(recs, cutoff, modelFilter),
      sessions: recs.map(toSessionRow)
    })
  }
  byProject.sort((a, b) => a.projectName.localeCompare(b.projectName))

  return { generatedAt: Date.now(), global, byModel, byProject }
}

function transcriptRoots(project: Project, sessions: readonly Session[]): string[] {
  const roots = new Set([project.path])
  for (const s of sessions) if (s.projectId === project.id) roots.add(sessionRoot(s))
  return [...roots]
}

interface ScopedTranscripts {
  transcripts: SessionTranscripts
  project: Project
  session: Session | undefined
}

async function scopedTranscripts(
  projects: readonly Project[],
  sessions: readonly Session[],
  includeArchived: boolean,
  breathe: () => Promise<void>
): Promise<ScopedTranscripts[]> {
  const byAgentId = new Map<string, Session>()
  for (const s of sessions) {
    if (s.agentSessionId) byAgentId.set(s.agentSessionId, s)
  }
  const out: ScopedTranscripts[] = []
  const roots = projects.flatMap((project) => transcriptRoots(project, sessions).map((root) => ({ project, root })))
  for (const { project, root } of roots) {
    for (const transcripts of await projectTranscripts(root, breathe)) {
      const hit = byAgentId.get(transcripts.agentSessionId)
      const session = hit?.projectId === project.id ? hit : undefined
      if (!session?.archived || includeArchived) out.push({ transcripts, project, session })
    }
  }
  return out
}

function toRecord(facts: SessionFacts, { transcripts, project, session }: ScopedTranscripts): SessionRecord {
  const agentSessionId = transcripts.agentSessionId
  return {
    ...facts,
    engine: 'claude',
    type: sessionType(session, facts.framedAs),
    sessionId: session?.id ?? null,
    agentSessionId,
    title: session?.title ?? agentSessionId,
    archived: session?.archived ?? false,
    projectId: project.id,
    projectName: project.name,
    lastBurn: session?.lastBurn
  }
}

export async function collectRecords(
  sessionStore: Pick<SessionStore, 'listAllSessions'>,
  projectStore: Pick<ProjectStore, 'listProjects'>,
  includeArchived: boolean
): Promise<SessionRecord[]> {
  const breathe = timeSlicer()
  const projects = projectStore.listProjects()
  const scoped = await scopedTranscripts(projects, sessionStore.listAllSessions(), includeArchived, breathe)
  prefetchFacts(scoped.map((s) => s.transcripts))
  const records: SessionRecord[] = []
  for (const s of scoped) {
    records.push(toRecord(await sessionFacts(s.transcripts), s))
    await breathe()
  }
  return records
}

export async function getContextStats(
  sessionStore: Pick<SessionStore, 'listAllSessions'>,
  projectStore: Pick<ProjectStore, 'listProjects'>,
  filters: ContextFilters = {}
): Promise<ContextStats> {
  return aggregate(await collectRecords(sessionStore, projectStore, filters.includeArchived !== false), filters)
}
