// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { NetworkMode, PermissionMode, PermissionRuleInfo, Project } from '@shared/protocol'
import { isCodexSession } from '@shared/codex'
import { useStore } from '../../store'
import {
  NETWORK_OPTIONS,
  NETWORK_PROJECT_TEACH,
  NETWORK_SETTING_LABEL,
  networkInheritLabel,
  networkOf
} from '../composer/network-options'
import { trace } from '../lib/trace'
import { MODE_OPTIONS, modeLabel } from './options'
import { CascadeSelect, ResetLink, SetEmpty, SettingRow, SideLbl } from './controls'
import { SandboxRows } from './SandboxRows'
import { FactDot } from '../lib/FactDot'

const api = window.api
const log = trace('settings')

const VERDICT: Record<PermissionRuleInfo['decision'], string> = { allow: 'Allow', deny: 'Deny' }

const RULES_TEACH =
  'Saved when you answer "always allow" or "always deny" on a permission prompt. Remove one and the next matching call asks again.'

function NetworkAccessRow({
  value,
  inheritLabel,
  teach,
  onChange
}: {
  value: NetworkMode | undefined
  inheritLabel: string
  teach: string
  onChange: (network: NetworkMode | null) => void
}) {
  const override = value === undefined ? undefined : networkOf(value)
  return (
    <SettingRow label={NETWORK_SETTING_LABEL} teach={teach} over={!!override} ctlClass={override ? 'overridden' : undefined}>
      <CascadeSelect
        ariaLabel={NETWORK_SETTING_LABEL}
        value={override ?? ''}
        inheritLabel={inheritLabel}
        options={NETWORK_OPTIONS}
        onChange={(v) => onChange(v ? networkOf(v) : null)}
      />
      {override && (
        <ResetLink label={`reset to ${inheritLabel.replace('Inherit', 'inherit')}`} onClick={() => onChange(null)} />
      )}
    </SettingRow>
  )
}

export const fmtSavedAt = (ms?: number): string =>
  ms ? new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''

export function ProjectPermissionsPanel({ project }: { project: Project }) {
  const appMode = useStore((s) => s.permissionMode)
  const setProjectSetting = useStore((s) => s.setProjectSetting)
  const hostsCodex = useStore((s) => s.sessions.some((x) => x.projectId === project.id && isCodexSession(x)))
  const [rules, setRules] = useState<PermissionRuleInfo[]>([])
  const shownProject = useRef(project.id)
  const override = project.settings?.permissionMode

  useEffect(() => {
    shownProject.current = project.id
    let cancelled = false
    api.listPermissionRules(project.id).then((r) => {
      if (!cancelled) setRules(r)
    })
    return () => {
      cancelled = true
    }
  }, [project.id])

  const remove = (toolName: string): void => {
    log('removePermissionRule', { projectId: project.id, toolName })
    const pid = project.id
    api.removePermissionRule(pid, toolName).then((r) => {
      if (shownProject.current === pid) setRules(r)
    })
  }

  return (
    <>
      <SettingRow
        label="Permission mode"
        teach="How much the agent may do before asking, for sessions in this project."
        over={!!override}
        ctlClass={override ? 'overridden' : undefined}
      >
        <CascadeSelect
          ariaLabel="Permission mode"
          value={override ?? ''}
          inheritLabel={`Inherit — App (${modeLabel(appMode)})`}
          options={MODE_OPTIONS}
          onChange={(v) => {
            log('write', { scope: 'project', key: 'permissionMode', value: v || null })
            setProjectSetting(project.id, { permissionMode: v ? (v as PermissionMode) : null })
          }}
        />
        {override && (
          <ResetLink
            label={`reset to inherit — App (${modeLabel(appMode)})`}
            onClick={() => {
              log('write', { scope: 'project', key: 'permissionMode', value: null })
              setProjectSetting(project.id, { permissionMode: null })
            }}
          />
        )}
      </SettingRow>

      {api.platform !== 'win32' && <SandboxRows projectId={project.id} />}

      {hostsCodex && (
        <NetworkAccessRow
          value={project.settings?.network}
          inheritLabel={networkInheritLabel(undefined)}
          teach={NETWORK_PROJECT_TEACH}
          onChange={(network) => {
            log('write', { scope: 'project', key: 'network', value: network })
            setProjectSetting(project.id, { network })
          }}
        />
      )}

      <SideLbl title={RULES_TEACH}>Remembered rules</SideLbl>

      {rules.length === 0 && <SetEmpty />}
      {rules.map((r) => (
        <div className="set-row cfg-row" key={`${r.decision}:${r.toolName}`}>
          <div className="info">
            <b>
              <span className={`vd ${r.decision}`}>{VERDICT[r.decision]}</span>
              {r.toolName}
            </b>
            <span>
              {r.savedFrom ? (
                <>
                  saved from a prompt in <i>{r.savedFrom}</i>
                  {r.savedAt ? (
                    <>
                      <FactDot />
                      {fmtSavedAt(r.savedAt)}
                    </>
                  ) : null}
                </>
              ) : (
                'saved from a permission prompt'
              )}
            </span>
          </div>
          <div className="ctl">
            <ResetLink label="remove" onClick={() => remove(r.toolName)} />
          </div>
        </div>
      ))}
    </>
  )
}
