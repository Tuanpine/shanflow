// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AgentEngine,
  EngineAuth,
  EngineLimits,
  EngineState,
  EngineUnavailableReason,
  ModelId,
  PlanUsage,
  ExternalEngine,
  ReviewTarget,
  StartProposal,
  StartSetup,
  SupportedModel,
  ThinkingMode
} from '@shared/protocol'
import { capsOf, enginesWith, isExternalEngine, modelEngine, planAllowed } from '@shared/engines'

const ENGINES: readonly AgentEngine[] = enginesWith((c) => c.nests)

export function startEngines(auth: Partial<Record<ExternalEngine, EngineAuth>>, models: readonly SupportedModel[]): AgentEngine[] {
  return ENGINES.filter((e) => !isExternalEngine(e) || auth[e] !== undefined || models.some((m) => modelEngine(m.value) === e))
}

export function initialSetup(proposal: StartProposal, models: readonly SupportedModel[]): StartSetup {
  const { model, ...rest } = proposal.plan
  if (model === undefined) return proposal.plan
  const listed = !models.length || models.some((m) => m.value === model)
  return listed && modelEngine(model) === proposal.plan.engine ? proposal.plan : rest
}

export function withEngine(setup: StartSetup, engine: AgentEngine): StartSetup {
  const { model: _model, effort: _effort, ...rest } = setup
  return { ...rest, engine, mode: setup.mode === 'plan' && !planAllowed(engine) ? 'default' : setup.mode }
}

export function withModel(setup: StartSetup, value: string): StartSetup {
  const { model: _model, ...rest } = setup
  return value ? { ...rest, model: value as ModelId } : rest
}

export function withEffort(setup: StartSetup, value: string): StartSetup {
  const { effort: _effort, ...rest } = setup
  return value ? { ...rest, effort: value as ThinkingMode } : rest
}

const CODEX_REASON: Partial<Record<EngineState, EngineUnavailableReason>> = {
  'signed-out': 'signed-out',
  rejected: 'signed-out',
  missing: 'missing',
  unsupported: 'missing',
  'cant-start': 'missing'
}

export interface CodexFacts {
  state?: EngineState | undefined
  reached: boolean
}

export function engineBlock(
  engine: AgentEngine,
  proposal: StartProposal,
  codex: CodexFacts
): EngineUnavailableReason | undefined {
  if (proposal.unavailable?.engine === engine) return proposal.unavailable.reason
  if (!isExternalEngine(engine)) return undefined
  return (codex.state && CODEX_REASON[codex.state]) || (codex.reached ? 'limit' : undefined)
}

export function targetWord(target: ReviewTarget | undefined): string {
  if (target?.kind === 'base-branch') return `commits since ${target.branch}`
  if (target?.kind === 'commit') return `commit ${target.sha}`
  return 'uncommitted changes'
}

export function worktreeAside(writers: number): string {
  if (writers === 0) return ''
  return writers === 1 ? '1 in a new worktree' : `${writers} in new worktrees`
}

interface UsageWindow {
  used: number
  resetsAt?: string | undefined
}

function engineWindows(engine: AgentEngine, plan: PlanUsage | undefined, limits: EngineLimits | null | undefined): UsageWindow[] {
  if (!capsOf(engine).limits) return []
  if (engine !== 'claude') return (limits?.windows ?? []).map((w) => ({ used: w.usedPercent, resetsAt: w.resetsAt }))
  return [plan?.fiveHour, plan?.sevenDay].flatMap((b) => (b ? [{ used: b.utilization, resetsAt: b.resetsAt }] : []))
}

export function limitResetAt(
  engine: AgentEngine,
  plan: PlanUsage | undefined,
  limits: EngineLimits | null | undefined
): number | undefined {
  const resets = engineWindows(engine, plan, limits)
    .filter((w) => w.used >= 100 && w.resetsAt)
    .map((w) => Date.parse(w.resetsAt!))
    .filter((t) => !Number.isNaN(t))
  return resets.length ? Math.max(...resets) : undefined
}
