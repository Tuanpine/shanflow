// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, EngineUnavailableReason, ModelId, StartProposal, StartSetup, ThinkingMode } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { engineDefaults } from '@shared/options'
import { useStore } from '../../../store'
import { ENGINE_MARK } from '../../icons'
import { modelShortLabel } from '../../lib/model-label'
import { FactDot } from '../../lib/FactDot'
import { effortPillLabel } from '../../composer/effort-rungs'
import { weekdayClock } from '../../schedules/when-words'
import { modeWord } from './CardControls'
import { limitResetAt } from './start-setup'
import { useOwnProjectId } from './useOwnProjectId'

export function useEngineDefaults(engine: AgentEngine): { model: ModelId; effort: ThinkingMode } {
  const ownProjectId = useOwnProjectId()
  const project = useStore((s) => s.projects.find((p) => p.id === ownProjectId)?.settings)
  const model = useStore((s) => s.model)
  const thinking = useStore((s) => s.thinking)
  const codexModel = useStore((s) => s.codexModel)
  const codexThinking = useStore((s) => s.codexThinking)
  const defaults = engineDefaults(engine, project, { model, thinking, codexModel, codexThinking })
  return { model: defaults.model, effort: defaults.thinking }
}

export function StartFacts({ proposal, setup }: { proposal: StartProposal; setup: StartSetup }) {
  const models = useStore((s) => s.supportedModels)
  const defaults = useEngineDefaults(setup.engine)
  const Mark = ENGINE_MARK[setup.engine]
  const model = modelShortLabel(setup.model ?? defaults.model, models)
  const effort = effortPillLabel(setup.effort ?? defaults.effort, setup.engine).toLowerCase()
  return (
    <div className="dc-facts" aria-label="What will run">
      <span className="ic">
        <Mark className="em" />
        {ENGINE_NAME[setup.engine]}
      </span>
      <Dot />
      <span>{`${model} ${effort}`}</span>
      <Dot />
      {setup.folder === 'worktree' && proposal.worktreeBranch ? (
        <span>
          new worktree <span className="mono">{proposal.worktreeBranch}</span>
        </span>
      ) : (
        <span>this folder</span>
      )}
      <Dot />
      <span>{proposal.kind === 'review' ? 'read-only' : modeWord(setup.engine, setup.mode)}</span>
    </div>
  )
}

const Dot = () => (
  <span className="dt">
    <FactDot />
  </span>
)

export const WHY: Record<EngineUnavailableReason, string> = {
  'signed-out': 'is signed out.',
  missing: 'isn’t installed.',
  limit: 'is past its usage limit.'
}
const FIX: Partial<Record<EngineUnavailableReason, string>> = { 'signed-out': 'Sign in to', missing: 'Set up' }

export function UnavailableLine({ proposal }: { proposal: StartProposal }) {
  const openSettings = useStore((s) => s.openSettings)
  const u = proposal.unavailable
  const resetAt = useStore((s) =>
    u?.reason === 'limit' ? limitResetAt(u.engine, s.planUsage, s.engineLimits.codex) : undefined
  )
  if (!u) return null
  const fix = FIX[u.reason]
  return (
    <div className="dc-note">
      {`${ENGINE_NAME[u.engine]} ${WHY[u.reason]}`}
      {resetAt !== undefined && ` Resets ${weekdayClock(resetAt)}.`}
      {fix && (
        <>
          {' '}
          <button type="button" className="dc-link" onClick={() => openSettings(u.engine)}>
            {`${fix} ${ENGINE_NAME[u.engine]}`}
          </button>
        </>
      )}
    </div>
  )
}
