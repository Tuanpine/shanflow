// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, EngineState, ModelId, PermissionMode, ScheduleDraft, ThinkingMode } from '@shared/protocol'
import { ENGINE_NAME, sessionEngine } from '@shared/codex'
import { engineDefaults } from '@shared/options'
import { useStore } from '../../store'
import { ENGINE_MARK } from '../icons'
import { modelShortLabel } from '../lib/model-label'
import { codexOffered, engineModels, newViewEngine } from '../composer/engine-models'
import { isWorkflowTier, rungsFor, effortPillLabel } from '../composer/effort-rungs'
import { modesFor, shownMode } from '../composer/mode-options'
import { BLOCKING_STATES, STATUS_WORD } from '../engines/engine-copy'
import { Pick, Seg, type Option } from './form-controls'
import { FactDot } from '../lib/FactDot'

export interface RunsOn {
  engine: AgentEngine
  model: ModelId
  effort: ThinkingMode
  mode: PermissionMode
}

export function useRunsOn(draft: ScheduleDraft): RunsOn {
  const settings = useStore((s) => s.projects.find((p) => p.id === draft.projectId)?.settings)
  const model = useStore((s) => s.model)
  const thinking = useStore((s) => s.thinking)
  const codexModel = useStore((s) => s.codexModel)
  const codexThinking = useStore((s) => s.codexThinking)
  const appMode = useStore((s) => s.permissionMode)
  const defaultEngine = useStore(newViewEngine)
  const engine = draft.engine ?? defaultEngine
  const defaults = engineDefaults(engine, settings, { model, thinking, codexModel, codexThinking })
  return {
    engine,
    model: draft.model ?? defaults.model,
    effort: draft.effort ?? defaults.thinking,
    mode: draft.permissionMode ?? shownMode(engine, settings?.permissionMode ?? appMode)
  }
}

const withEngine = (draft: ScheduleDraft, engine: AgentEngine, mode: PermissionMode): ScheduleDraft => ({
  ...draft,
  engine,
  model: undefined,
  effort: undefined,
  permissionMode: shownMode(engine, mode)
})

const withCurrent = (options: { value: string; label: string }[], value: string, label: string) =>
  options.some((o) => o.value === value) ? options : [{ value, label }, ...options]

function useCodexBlock(value: RunsOn): { offered: boolean; blocked: EngineState | undefined } {
  const offered = useStore(codexOffered)
  const codex = useStore((s) => s.engineAuth.codex?.state)
  const blocked = offered && value.engine !== 'codex' && codex && BLOCKING_STATES.has(codex) ? codex : undefined
  return { offered, blocked }
}

function EngineSeg({ draft, value, onDraft }: RowsProps) {
  const { offered, blocked } = useCodexBlock(value)
  if (!offered) return null
  const options: Option<AgentEngine>[] = (['claude', 'codex'] as const).map((e) => {
    const Mark = ENGINE_MARK[e]
    return { value: e, disabled: e === 'codex' && !!blocked, label: <><Mark className="em" aria-hidden="true" />{ENGINE_NAME[e]}</> }
  })
  return <Seg label="Engine" value={value.engine} options={options} onPick={(e) => onDraft(withEngine(draft, e, value.mode))} />
}

function EngineFix({ value }: { value: RunsOn }) {
  const { blocked } = useCodexBlock(value)
  const openSettings = useStore((s) => s.openSettings)
  if (!blocked) return null
  return (
    <span className="hint">
      Codex: {STATUS_WORD[blocked].toLowerCase()}
      <FactDot />
      <button type="button" className="fix" onClick={() => openSettings('codex')}>
        Sign in
      </button>
    </span>
  )
}

interface RowsProps {
  draft: ScheduleDraft
  value: RunsOn
  onDraft: (draft: ScheduleDraft) => void
}

function ModelPicks({ draft, value, onDraft }: RowsProps) {
  const models = useStore((s) => s.supportedModels)
  const modelOptions = engineModels(models, value.engine).map((m) => ({ value: m.value, label: modelShortLabel(m.value, models) }))
  const effortOptions = rungsFor(value.engine)
    .filter((r) => !isWorkflowTier(r.value))
    .map((r) => ({ value: r.value, label: r.label }))
  return (
    <>
      <Pick label="Model" value={value.model} options={withCurrent(modelOptions, value.model, modelShortLabel(value.model, models))} onPick={(v) => onDraft({ ...draft, model: v })} />
      <Pick
        label="Effort"
        value={value.effort}
        options={withCurrent(effortOptions, value.effort, effortPillLabel(value.effort, value.engine))}
        onPick={(v) => onDraft({ ...draft, effort: v as ThinkingMode })}
      />
    </>
  )
}

const FOLDERS: Option<'here' | 'worktree'>[] = [
  { value: 'here', label: 'Project folder' },
  { value: 'worktree', label: 'New worktree each run', title: 'Own branch per run' }
]

export function NewSessionRows({ draft, value, onDraft }: RowsProps) {
  const worktree = draft.target.kind === 'new-session' && draft.target.worktree
  return (
    <>
      <span className="k">Runs on</span>
      <div className="c">
        <span className="row-inl">
          <EngineSeg draft={draft} value={value} onDraft={onDraft} />
          <ModelPicks draft={draft} value={value} onDraft={onDraft} />
        </span>
        <EngineFix value={value} />
      </div>
      <span className="k">Permissions</span>
      <div className="c">
        <Pick
          label="Permissions"
          title="Unanswered asks are denied after 45 min"
          value={value.mode}
          options={modesFor(value.engine).map((m) => ({ value: m.value, label: m.short }))}
          onPick={(v) => onDraft({ ...draft, permissionMode: v as PermissionMode })}
        />
        {value.mode === 'bypass' && <span className="hint warn">Runs act without asking</span>}
      </div>
      <span className="k">Folder</span>
      <div className="c">
        <Seg label="Folder" value={worktree ? 'worktree' : 'here'} options={FOLDERS} onPick={(f) => onDraft({ ...draft, target: { kind: 'new-session', worktree: f === 'worktree' } })} />
      </div>
    </>
  )
}

export function SessionFact({ sessionId }: { sessionId: string }) {
  const session = useStore((s) => s.sessions.find((x) => x.id === sessionId))
  const options = useStore((s) => s.effectiveOptions(sessionId))
  const models = useStore((s) => s.supportedModels)
  const engine = session ? sessionEngine(session) : 'claude'
  const Mark = ENGINE_MARK[engine]
  const mode = modesFor(engine).find((m) => m.value === shownMode(engine, options.permissionMode))?.short
  return (
    <span className="fixed">
      This session’s <Mark className="em" aria-hidden="true" />
      <span>
        {modelShortLabel(options.model, models)}
        {mode && (
          <>
            <FactDot />
            {mode}
          </>
        )}
      </span>
    </span>
  )
}
