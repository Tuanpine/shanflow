// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, UsageCaps, UsageEngine } from '@shared/protocol'
import { collectRecords, type SessionRecord } from './context-stats'
import { collectSourceRecords } from './turn-source-records'
import type { ProjectStore, SessionStore, UsageTurnSource } from '../ports'

export type UsageSources = Partial<Record<AgentEngine, UsageTurnSource>>
export type CapsByEngine = Partial<Record<AgentEngine, UsageCaps>>
type Stores = readonly [Pick<SessionStore, 'listAllSessions'>, Pick<ProjectStore, 'listProjects'>]

export const TRANSCRIPT_CAPS: UsageCaps = { cacheReads: true, coldWrites: true, compactions: true, planCard: true }

export interface EngineRecords {
  records: SessionRecord[]
  capsByEngine: CapsByEngine
}

export async function collectEngineRecords(
  stores: Stores,
  engine: UsageEngine,
  sources: UsageSources,
  includeArchived: boolean
): Promise<EngineRecords> {
  if (engine === 'claude') return { records: await collectRecords(...stores, includeArchived), capsByEngine: { claude: TRANSCRIPT_CAPS } }
  if (engine !== 'all') {
    const source = sources[engine]
    if (!source) throw new Error(`no usage source for ${engine}`)
    return { records: await collectSourceRecords(...stores, source, includeArchived), capsByEngine: { [engine]: source.caps } }
  }
  const claude = await collectEngineRecords(stores, 'claude', sources, includeArchived)
  const others = await Promise.all(
    Object.values(sources).map(async (source) => ({ source, records: await collectSourceRecords(...stores, source, includeArchived) }))
  )
  const joined = others.filter((o) => o.records.length > 0)
  return {
    records: [...claude.records, ...joined.flatMap((o) => o.records)],
    capsByEngine: { ...claude.capsByEngine, ...Object.fromEntries(joined.map((o) => [o.source.engine, o.source.caps])) }
  }
}
