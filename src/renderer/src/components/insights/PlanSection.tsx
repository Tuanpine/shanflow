// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ENGINE_NAME } from '@shared/codex'
import type { AgentEngine, UsageEngine } from '@shared/protocol'
import { useStore } from '../../store'
import { ENGINE_MARK } from '../icons'
import { useEngineLimits } from '../sidebar/useEngineLimits'
import { usePlanUsage } from './usePlanUsage'
import { useEngineLimitHistory } from './useEngineLimitHistory'
import { PlanCard } from './PlanCard'
import { PlanAllLines } from './PlanAllLines'
import { claudePlan, codexPlan, hasCurve, weeklyBucket, type EnginePlan } from './plan-engines'

function PlanMark({ engine }: { engine: AgentEngine }): React.JSX.Element {
  const Mark = ENGINE_MARK[engine]
  return <Mark className="eng-ic" role="img" aria-label={ENGINE_NAME[engine]} />
}

export function PlanSection({
  engine,
  mixed,
  planCard,
  onPick
}: {
  engine: UsageEngine
  mixed: boolean
  planCard: boolean
  onPick: (engine: AgentEngine) => void
}): React.JSX.Element | null {
  const { plan, history, ready } = usePlanUsage()
  const codexReady = useStore((s) => s.engineAuth.codex?.state === 'ready')
  const { limits, now } = useEngineLimits('codex', codexReady && engine !== 'claude')
  const codexHistory = useEngineLimitHistory('codex', codexReady && engine === 'codex')
  const claude = plan ? claudePlan(plan) : null
  const codex = codexPlan(limits, now)

  if (engine === 'antigravity') return null
  if (engine === 'codex') {
    if (!codex) return null
    const curve = hasCurve(weeklyBucket(codex.weekly), codexHistory, now)
    return <PlanCard reading={codex} history={codexHistory} curve={curve} ready mark={<PlanMark engine="codex" />} />
  }
  const both = [claude, codex].filter((p): p is EnginePlan => p !== null)
  if (engine === 'all' && mixed && both.length > 1)
    return <PlanCard reading={null} history={[]} ready lines={<PlanAllLines plans={both} onPick={onPick} />} />
  if (!planCard) return null
  return <PlanCard reading={claude} history={history} ready={ready} mark={mixed && <PlanMark engine="claude" />} />
}
