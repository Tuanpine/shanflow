// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
import { useStore } from '../../store'
import { pillEngine } from '../composer/engine-models'
import { limitRows, planRows, reachedNote, type LimitRow } from './limit-rows'
import { useEngineLimits } from './useEngineLimits'
import { usePlanUsage } from './usePlanUsage'

export interface UsageEngine {
  engine: AgentEngine
  rows: LimitRow[]
  note?: string | undefined
}

export interface UsageEngines {
  engines: UsageEngine[]
  selected: AgentEngine
  multi: boolean
}

export function useUsageEngines(planOpen: boolean): UsageEngines {
  const plan = usePlanUsage(planOpen)
  const codexReady = useStore((s) => s.engineAuth.codex?.state === 'ready')
  const { limits, now } = useEngineLimits('codex', codexReady)
  const agyReady = useStore((s) => s.engineAuth.antigravity?.state === 'ready')
  const agy = useEngineLimits('antigravity', agyReady)
  const selected = useStore(pillEngine)
  const claude: UsageEngine = { engine: 'claude', rows: plan ? planRows(plan, Date.now()) : [] }
  const codex: UsageEngine = codexReady
    ? { engine: 'codex', rows: limitRows(limits, now), note: reachedNote(limits, now) }
    : { engine: 'codex', rows: [] }
  const antigravity: UsageEngine = agyReady
    ? { engine: 'antigravity', rows: limitRows(agy.limits, agy.now), note: reachedNote(agy.limits, agy.now) }
    : { engine: 'antigravity', rows: [] }
  const engines = [claude, codex, antigravity].filter((e) => e.rows.length > 0)
  return { engines, selected, multi: engines.length > 1 }
}
