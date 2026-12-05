// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ModelId, Project, ThinkingMode } from '@shared/protocol'
import { useStore } from '../../store'
import { engineModels } from '../composer/engine-models'
import {
  CODEX_PRIVACY_SENT,
  CODEX_PRIVACY_TEACH,
  OPENAI_PRIVACY_URL,
  OPENAI_TERMS_URL
} from '../engines/engine-copy'
import { listedModel } from '../lib/model-label'
import { trace } from '../lib/trace'
import { EFFORT_OPTIONS } from './options'
import { SetGroup, SettingRow } from './controls'
import { withCurrent } from './engine-controls'
import { useCodexRoster } from './useCodexRoster'
import { PluginsRow } from './PluginsRow'
import { FactDot, Facts } from '../lib/FactDot'

const api = window.api
const log = trace('settings')

export const CODEX_EFFORT_TEACH =
  'Codex’s rungs: Low · Medium · High · Extra. Ultra, which lets Codex start its own sub-agents, is picked per run in the composer.'


function NewSessionRows() {
  const codexModel = useStore((s) => s.codexModel)
  const setCodexModel = useStore((s) => s.setCodexModel)
  const codexThinking = useStore((s) => s.codexThinking)
  const setCodexThinking = useStore((s) => s.setCodexThinking)
  const supportedModels = useStore((s) => s.supportedModels)
  const models = engineModels(supportedModels, 'codex').map((m) => ({ value: m.value, label: m.displayName }))
  const value = listedModel(codexModel, supportedModels)
  return (
    <SetGroup label="New sessions">
      <SettingRow
        label="Model"
        teach="New Codex sessions start on this, unless a project overrides it. The list is Codex’s own."
      >
        <select
          className="cascade-pick"
          value={value}
          aria-label="Codex default model"
          onChange={(e) => {
            log('write', { scope: 'app', key: 'codexModel', value: e.target.value })
            setCodexModel(e.target.value as ModelId)
          }}
        >
          {withCurrent(models, value).map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </SettingRow>
      <SettingRow label="Effort" teach={CODEX_EFFORT_TEACH}>
        <select
          className="cascade-pick"
          value={codexThinking}
          aria-label="Codex default effort"
          onChange={(e) => {
            log('write', { scope: 'app', key: 'codexThinking', value: e.target.value })
            setCodexThinking(e.target.value as ThinkingMode)
          }}
        >
          {EFFORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </SettingRow>
    </SetGroup>
  )
}

const rosterLine = (names: string[] | null): string => (names ? names.join(' · ') || 'None' : '')

function ToolsGroup({ project, active }: { project?: Project | undefined; active: boolean }) {
  const roster = useCodexRoster(project?.id, active)
  const names = roster && roster.filter((s) => s.source !== 'project').map((s) => s.name)
  return (
    <SetGroup label="Tools">
      <div className="set-row cfg-row">
        <div className="info">
          <span className="lbl-row">
            <b>MCP servers</b>
          </span>
          <span>
            <Facts text={rosterLine(names)} />
          </span>
        </div>
        <div className="ctl">
          <button
            type="button"
            className="reset-link"
            onClick={() => void api.openCodexConfig()}
          >
            ~/.codex/config.toml ↗
          </button>
        </div>
      </div>
      <PluginsRow engine="codex" projectId={project?.id} active={active} />
    </SetGroup>
  )
}

function PrivacyGroup() {
  return (
    <SetGroup label="Privacy">
      <SettingRow label="Sent to OpenAI" teach={CODEX_PRIVACY_TEACH} consq={CODEX_PRIVACY_SENT}>
        <a className="lnk" href={OPENAI_TERMS_URL} target="_blank" rel="noreferrer">
          Terms ↗
        </a>
        <FactDot />
        <a className="lnk" href={OPENAI_PRIVACY_URL} target="_blank" rel="noreferrer">
          Privacy ↗
        </a>
      </SettingRow>
    </SetGroup>
  )
}

export function CodexDefaults({ project, active }: { project?: Project | undefined; active: boolean }) {
  return (
    <>
      <NewSessionRows />
      <ToolsGroup project={project} active={active} />
      <PrivacyGroup />
    </>
  )
}
