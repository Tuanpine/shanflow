// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ModelId, OptionPatch, Project, SupportedModel, ThinkingMode } from '@shared/protocol'
import { AUTO_COMPACT_DEFAULT_AT } from '@shared/protocol'
import { engineTier } from '@shared/options'
import { CODEX_DEFAULT_MODEL } from '@shared/codex'
import { useStore } from '../../store'
import { trace } from '../lib/trace'
import { listedModel, modelName } from '../lib/model-label'
import { appTier, engineModels } from '../composer/engine-models'
import { EFFORT_OPTIONS, effortLabel } from './options'
import { CEILING_STOPS, fmtCeiling } from './ceiling'
import { withCurrent } from './engine-controls'
import { CascadeSelect, ResetLink, Seg, SettingRow } from './controls'
import { useStyleOptions } from './OutputStyleRow'

const log = trace('settings')

type Option = { value: string; label: string }

const DW_OPTIONS: { value: 'on' | 'off' | null; label: string; title?: string }[] = [
  { value: null, label: 'Default by plan' },
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' }
]

const codexModelName = (v: ModelId, models: SupportedModel[]): string =>
  v === CODEX_DEFAULT_MODEL && listedModel(v, models) === v ? 'Default' : modelName(v, models)

const onOff = (on: boolean): string => (on ? 'On' : 'Off')

function useProjectWrite(project: Project): (key: keyof OptionPatch, patch: OptionPatch) => void {
  const setProjectSetting = useStore((s) => s.setProjectSetting)
  return (key, patch) => {
    log('write', { scope: 'project', key, value: patch[key] })
    setProjectSetting(project.id, patch)
  }
}

export function TriSeg({
  ariaLabel,
  value,
  inheritLabel,
  onChange
}: {
  ariaLabel: string
  value: boolean | undefined
  inheritLabel: string
  onChange: (v: boolean | null) => void
}) {
  const cur = value === undefined ? 'inherit' : value ? 'on' : 'off'
  return (
    <Seg
      ariaLabel={ariaLabel}
      options={[
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
        { value: 'inherit', label: inheritLabel }
      ]}
      value={cur}
      onChange={(v) => onChange(v === 'inherit' ? null : v === 'on')}
    />
  )
}

function OverrideRow({
  label,
  ariaLabel,
  teach,
  value,
  inherit,
  options,
  onChange
}: {
  label: string
  ariaLabel: string
  teach: string
  value: string
  inherit: string
  options: Option[]
  onChange: (v: string | null) => void
}) {
  const over = value !== ''
  const inheritLabel = `Inherit — App (${inherit})`
  return (
    <SettingRow label={label} teach={teach} over={over} ctlClass={over ? 'overridden' : undefined}>
      <CascadeSelect
        ariaLabel={ariaLabel}
        value={value}
        inheritLabel={inheritLabel}
        options={options}
        onChange={(v) => onChange(v || null)}
      />
      {over && <ResetLink label={`reset to inherit — App (${inherit})`} onClick={() => onChange(null)} />}
    </SettingRow>
  )
}

export function ClaudeStartRows({ project }: { project: Project }) {
  const supportedModels = useStore((s) => s.supportedModels)
  const appModel = useStore((s) => appTier(s, 'claude').model)
  const appThinking = useStore((s) => s.thinking)
  const appCeiling = useStore((s) => s.autoCompactCeiling)
  const appIdle = useStore((s) => s.autoCompactIdle)
  const appStyle = useStore((s) => s.outputStyle)
  const styles = useStyleOptions()
  const setDynamicWorkflows = useStore((s) => s.setDynamicWorkflows)
  const write = useProjectWrite(project)
  const o = project.settings
  const own = engineTier('claude', o)
  const dw = project.dynamicWorkflows ?? null

  return (
    <>
      <OverrideRow
        label="Model"
        ariaLabel="Model"
        teach="New Claude sessions in this project start on this model."
        value={own.model ? listedModel(own.model, supportedModels) : ''}
        inherit={modelName(appModel, supportedModels)}
        options={engineModels(supportedModels, 'claude').map((m) => ({ value: m.value, label: m.displayName }))}
        onChange={(v) => write('model', { model: v as ModelId | null })}
      />
      <OverrideRow
        label="Effort"
        ariaLabel="Effort"
        teach="Reasoning depth per turn."
        value={o?.thinking ?? ''}
        inherit={effortLabel(appThinking)}
        options={EFFORT_OPTIONS}
        onChange={(v) => write('thinking', { thinking: v as ThinkingMode | null })}
      />
      <OverrideRow
        label="Output style"
        ariaLabel="Output style"
        teach="How Claude answers in this project's new sessions; a session's own /output-style still wins."
        value={o?.outputStyle ?? ''}
        inherit={appStyle || 'Default'}
        options={withCurrent(styles, o?.outputStyle, o?.outputStyle)}
        onChange={(v) => write('outputStyle', { outputStyle: v })}
      />
      <OverrideRow
        label="Auto-compact threshold"
        ariaLabel="Auto-compact threshold"
        teach="Where a 1M session compacts — the number is the fire point. Tighter = cheaper turns; looser = more retained context at a higher per-turn cost. Applies to 1M models."
        value={o?.autoCompactCeiling ? String(o.autoCompactCeiling) : ''}
        inherit={fmtCeiling(appCeiling || AUTO_COMPACT_DEFAULT_AT)}
        options={CEILING_STOPS.map((n) => ({ value: String(n), label: fmtCeiling(n) }))}
        onChange={(v) => write('autoCompactCeiling', { autoCompactCeiling: v ? Number(v) : null })}
      />
      <SettingRow
        label="Auto-compact idle sessions"
        teach="Summarizes idle sessions so the next send re-writes fewer tokens cold. Each compaction shows as a divider in the thread."
        over={o?.autoCompactIdle != null}
      >
        <TriSeg
          ariaLabel="Auto-compact idle sessions"
          value={o?.autoCompactIdle ?? undefined}
          inheritLabel={`Inherit — App (${onOff(appIdle)})`}
          onChange={(v) => write('autoCompactIdle', { autoCompactIdle: v })}
        />
      </SettingRow>
      <SettingRow
        label="Dynamic workflows"
        teach="Lets a run orchestrate multi-agent workflows (the Max and Ultra rungs); the effort ladder names it per run."
        consq="Fleet-scale token burn."
      >
        <Seg
          ariaLabel="Dynamic workflows"
          options={DW_OPTIONS}
          value={dw}
          onChange={(v) => {
            log('write', { scope: 'project', key: 'dynamicWorkflows', value: v })
            setDynamicWorkflows(project.id, v)
          }}
        />
      </SettingRow>
    </>
  )
}

export function CodexStartRows({ project }: { project: Project }) {
  const supportedModels = useStore((s) => s.supportedModels)
  const appModel = useStore((s) => appTier(s, 'codex').model)
  const appThinking = useStore((s) => appTier(s, 'codex').thinking)
  const write = useProjectWrite(project)
  const o = project.settings
  const value = o?.codexModel ? listedModel(o.codexModel, supportedModels) : ''
  const models = engineModels(supportedModels, 'codex').map((m) => ({ value: m.value, label: m.displayName }))

  return (
    <>
      <OverrideRow
        label="Model"
        ariaLabel="Codex model"
        teach="New Codex sessions in this project start on this model."
        value={value}
        inherit={codexModelName(appModel, supportedModels)}
        options={withCurrent(models, value)}
        onChange={(v) => write('codexModel', { codexModel: v as ModelId | null })}
      />
      <OverrideRow
        label="Effort"
        ariaLabel="Codex effort"
        teach="Reasoning depth per turn, on Codex's own rungs."
        value={o?.codexThinking ?? ''}
        inherit={effortLabel(appThinking)}
        options={EFFORT_OPTIONS}
        onChange={(v) => write('codexThinking', { codexThinking: v as ThinkingMode | null })}
      />
    </>
  )
}
