// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, ThinkingMode } from '@shared/protocol'

export type EffortRung = ThinkingMode

export const RUNGS: { value: EffortRung; label: string; level: string; education: string }[] = [
  { value: 'low', label: 'Low', level: 'low', education: 'Low — quickest, lightest on your limits' },
  { value: 'medium', label: 'Medium', level: 'medium', education: 'Medium — everyday edits' },
  { value: 'high', label: 'High', level: 'high', education: 'High — the durable default' },
  {
    value: 'extra',
    label: 'Extra',
    level: 'xhigh',
    education: 'Extra — deepest reasoning on hard problems'
  },
  {
    value: 'max',
    label: 'Max',
    level: 'high',
    education: 'Max — High plus orchestrated multi-agent workflows'
  },
  {
    value: 'ultra',
    label: 'Ultra',
    level: 'xhigh',
    education: 'Ultra — Extra plus orchestrated multi-agent workflows'
  }
]

export const CODEX_RUNGS: typeof RUNGS = [
  ...RUNGS.filter((r) => r.value !== 'max' && r.value !== 'ultra'),
  {
    value: 'ultra',
    label: 'Ultra',
    level: 'ultra',
    education: 'Ultra — deepest reasoning; Codex hands work to sub-agents without being asked'
  }
]

export interface TierCopy {
  readonly mark?: string
}

const TIER_COPY: Record<AgentEngine, TierCopy> = {
  claude: {
    mark: '· workflows on'
  },
  codex: {}
}

export function rungsFor(engine: AgentEngine): typeof RUNGS {
  return engine === 'codex' ? CODEX_RUNGS : RUNGS
}

export function tierCopy(engine: AgentEngine): TierCopy {
  return TIER_COPY[engine]
}

export function isWorkflowTier(t: ThinkingMode): boolean {
  return t === 'max' || t === 'ultra'
}

function onLadder(rung: EffortRung, engine: AgentEngine): EffortRung {
  const ladder = rungsFor(engine)
  if (ladder.some((r) => r.value === rung)) return rung
  const level = RUNGS.find((r) => r.value === rung)?.level
  return ladder.find((r) => r.level === level)?.value ?? rung
}

export function effortPillLabel(t: ThinkingMode, engine: AgentEngine = 'claude'): string {
  const shown = onLadder(t, engine)
  return rungsFor(engine).find((r) => r.value === shown)?.label ?? t
}

export function rungGated(rung: EffortRung, levels?: string[], engine: AgentEngine = 'claude'): boolean {
  if (!levels) return false
  const level = rungsFor(engine).find((r) => r.value === rung)?.level ?? rung
  return !levels.includes(level)
}

export function rungGateReason(rung: EffortRung, engine: AgentEngine = 'claude'): string {
  const r = rungsFor(engine).find((x) => x.value === rung)
  return `${r?.label ?? rung} needs model support`
}

export function availableRungs(levels?: string[], engine: AgentEngine = 'claude'): typeof RUNGS {
  const ladder = rungsFor(engine)
  const usable = ladder.filter((r) => !rungGated(r.value, levels, engine))
  return usable.length ? usable : ladder
}

export function shownRungIdx(rung: EffortRung, rungs: typeof RUNGS, engine: AgentEngine = 'claude'): number {
  const ladder = rungsFor(engine)
  const wanted = onLadder(rung, engine)
  const exact = rungs.findIndex((r) => r.value === wanted)
  if (exact >= 0) return exact
  const want = ladder.findIndex((r) => r.value === wanted)
  let idx = 0
  rungs.forEach((r, i) => {
    if (ladder.findIndex((x) => x.value === r.value) <= want) idx = i
  })
  return idx
}
