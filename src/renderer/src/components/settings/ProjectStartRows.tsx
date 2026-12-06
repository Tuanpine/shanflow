// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ExternalEngine, ModelId, OptionPatch, Project, SupportedModel, ThinkingMode } from '@shared/protocol'
import { AUTO_COMPACT_DEFAULT_AT } from '@shared/protocol'
import { engineTier } from '@shared/options'
import { ENGINES, ENGINE_NAME, capsOf } from '@shared/engines'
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

const engineModelName = (engine: ExternalEngine, v: ModelId, models: SupportedModel[]): string =>
  v === ENGINES[engine].defaultModel && listedModel(v, models) === v ? 'Default' : modelName(v, models)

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

export function EngineStartRows({ project, engine }: { project: Project; engine: ExternalEngine }) {
  const supportedModels = useStore((s) => s.supportedModels)
  const appModel = useStore((s) => appTier(s, engine).model)
  const appThinking = useStore((s) => appTier(s, engine).thinking)
  const write = useProjectWrite(project)
  const keys = ENGINES[engine].settingsKeys!
  const name = ENGINE_NAME[engine]
  const own = project.settings?.[keys.model]
  const value = own ? listedModel(own, supportedModels) : ''
  const models = engineModels(supportedModels, engine).map((m) => ({ value: m.value, label: m.displayName }))
  const efforts = EFFORT_OPTIONS.filter((o) => capsOf(engine).efforts.includes(o.value))

  return (
    <>
      <OverrideRow
        label="Model"
        ariaLabel={`${name} model`}
        teach={`New ${name} sessions in this project start on this model.`}
        value={value}
        inherit={engineModelName(engine, appModel, supportedModels)}
        options={withCurrent(models, value)}
        onChange={(v) => write(keys.model, { [keys.model]: v as ModelId | null })}
      />
      {efforts.length > 0 && (
        <OverrideRow
          label="Effort"
          ariaLabel={`${name} effort`}
          teach={`Reasoning depth per turn, on ${name}'s own rungs.`}
          value={project.settings?.[keys.thinking] ?? ''}
          inherit={effortLabel(appThinking)}
          options={efforts}
          onChange={(v) => write(keys.thinking, { [keys.thinking]: v as ThinkingMode | null })}
        />
      )}
    </>
  )
}
