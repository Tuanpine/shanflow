// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { AgentEngine, PermissionMode, StartProposal, StartSetup } from '@shared/protocol'
import { ENGINE_NAME, isExternalEngine } from '@shared/engines'
import { useStore } from '../../../store'
import { ENGINE_MARK } from '../../icons'
import { listedModel, modelShortLabel } from '../../lib/model-label'
import { effortPillLabel, isWorkflowTier, rungsFor } from '../../composer/effort-rungs'
import { engineModels } from '../../composer/engine-models'
import { modesFor, shownMode } from '../../composer/mode-options'
import { Choice, Pick } from './CardControls'
import { WHY, useEngineDefaults } from './StartFacts'
import { engineBlock, startEngines, withEffort, withEngine, withModel } from './start-setup'

interface RowProps {
  proposal: StartProposal
  setup: StartSetup
  onChange: (setup: StartSetup) => void
}

export function StartOptions({ id, ...row }: RowProps & { id?: string | undefined }) {
  return (
    <div className="dc-optblock" id={id} role="group" aria-label="Options">
      <EngineRow {...row} />
      <ModelRow {...row} />
      <FolderRow {...row} />
      <AccessRow {...row} />
    </div>
  )
}

function EngineRow({ proposal, setup, onChange }: RowProps) {
  const auths = useStore((s) => s.engineAuth)
  const limits = useStore((s) => s.engineLimits)
  const engines = useStore(useShallow((s) => startEngines(s.engineAuth, s.supportedModels)))
  const facts = (e: AgentEngine) => (isExternalEngine(e) ? { state: auths[e]?.state, reached: !!limits[e]?.reached } : { reached: false })
  const blocked = (e: AgentEngine) => (e === setup.engine ? undefined : engineBlock(e, proposal, facts(e)))
  return (
    <>
      <span className="dc-t">Engine</span>
      <span className="dc-chs" role="radiogroup" aria-label="Engine">
        {engines.map((e) => {
          const Mark = ENGINE_MARK[e]
          const reason = blocked(e)
          return (
            <Choice
              key={e}
              on={e === setup.engine}
              disabled={!!reason}
              title={reason && `${ENGINE_NAME[e]} ${WHY[reason]}`.replace(/\.$/, '')}
              onPick={() => onChange(withEngine(setup, e))}
            >
              <Mark className="em" />
              {ENGINE_NAME[e]}
            </Choice>
          )
        })}
      </span>
    </>
  )
}

function ModelRow({ setup, onChange }: RowProps) {
  const models = useStore((s) => s.supportedModels)
  const defaults = useEngineDefaults(setup.engine)
  const modelOptions = engineModels(models, setup.engine).map((m) => ({ value: m.value, label: modelShortLabel(m.value, models) }))
  const effortOptions = rungsFor(setup.engine)
    .filter((r) => !isWorkflowTier(r.value))
    .map((r) => ({ value: r.value, label: r.label }))
  return (
    <>
      <span className="dc-t">Model</span>
      <span className="dc-facts">
        <Pick
          label="Model"
          value={setup.model ? listedModel(setup.model, models) : ''}
          options={[{ value: '', label: `Default (${modelShortLabel(defaults.model, models)})` }, ...modelOptions]}
          onPick={(v) => onChange(withModel(setup, v))}
        />
        {effortOptions.length > 0 && (
          <Pick
            label="Effort"
            value={setup.effort ?? ''}
            options={[{ value: '', label: `Default (${effortPillLabel(defaults.effort, setup.engine)})` }, ...effortOptions]}
            onPick={(v) => onChange(withEffort(setup, v))}
          />
        )}
      </span>
    </>
  )
}

function FolderRow({ proposal, setup, onChange }: RowProps) {
  if (proposal.kind === 'review' || !proposal.worktreeBranch)
    return (
      <Locked label="Folder" value="This folder">
        {proposal.kind === 'review' && 'A review reads your uncommitted changes here, in place.'}
      </Locked>
    )
  return (
    <>
      <span className="dc-t">Folder</span>
      <span className="dc-chs" role="radiogroup" aria-label="Folder">
        <Choice on={setup.folder === 'here'} onPick={() => onChange({ ...setup, folder: 'here' })}>
          This folder
        </Choice>
        <Choice on={setup.folder === 'worktree'} onPick={() => onChange({ ...setup, folder: 'worktree' })}>
          New worktree
        </Choice>
      </span>
    </>
  )
}

function AccessRow({ proposal, setup, onChange }: RowProps) {
  if (proposal.kind === 'review')
    return (
      <Locked label="Access" value="Read-only">
        A review never edits. Start a task to change files.
      </Locked>
    )
  return (
    <>
      <span className="dc-t">Access</span>
      <span className="dc-facts">
        <Pick
          label="Access"
          value={shownMode(setup.engine, setup.mode)}
          options={modesFor(setup.engine).map((m) => ({ value: m.value, label: m.short }))}
          onPick={(v) => onChange({ ...setup, mode: v as PermissionMode })}
        />
      </span>
    </>
  )
}

function Locked({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <>
      <span className="dc-t">{label}</span>
      <span className="lock">{value}</span>
      {children && <span className="dc-hint">{children}</span>}
    </>
  )
}
