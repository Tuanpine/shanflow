// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionMode } from '@shared/protocol'
import { useStore } from '../../store'
import { codexOffered } from '../composer/engine-models'
import { trace } from '../lib/trace'
import { CascadeNote, Seg, SetGroup, SettingRow } from './controls'
import { ComputerUseRow } from './ComputerUseRow'

const log = trace('settings')

const MODE_SEG: { value: PermissionMode; label: string }[] = [
  { value: 'default', label: 'Ask' },
  { value: 'acceptEdits', label: 'Accept edits' },
  { value: 'plan', label: 'Plan' },
  { value: 'auto', label: 'Auto' },
  { value: 'bypass', label: 'Bypass' }
]

const CODEX_AUTO_TEACH = 'In Codex sessions, Codex’s reviewer decides and nothing asks you.'

const modeTeach = (codex: boolean): string =>
  `${codex ? 'Every engine, one question: what may it do without asking? ' : ''}Ask confirms anything with consequences. Accept edits auto-approves file writes. Plan drafts a plan first${codex ? ' — Codex has none, so its sessions start in Ask' : ''}. Auto lets a safety classifier approve routine calls and brings you only the risky ones — with the reason shown. Bypass skips every check.${codex ? ` ${CODEX_AUTO_TEACH}` : ''}`

export function PermissionsPanel() {
  const mode = useStore((s) => s.permissionMode)
  const setMode = useStore((s) => s.setPermissionMode)
  const codex = useStore(codexOffered)

  return (
    <>
      <SettingRow
        label="Default permission mode"
        teach={modeTeach(codex)}
        consq="Bypass skips every check — use it knowingly."
      >
        <Seg
          ariaLabel="Default permission mode"
          options={MODE_SEG}
          value={mode}
          onChange={(v) => {
            log('write', { scope: 'app', key: 'permissionMode', value: v })
            setMode(v)
          }}
        />
      </SettingRow>

      <ComputerUseRow />

      <SetGroup label="Always true">
        <SettingRow
          label="Sends to another session ask first"
          teach="Every mode, every engine — even Accept edits, Auto or Bypass. Two exceptions you can see: a session you trust (the composer’s trust pill) and a session’s own nested sessions."
        >
          <span className="prov-state">unless trusted</span>
        </SettingRow>
        <SettingRow
          label="Destructive actions are marked"
          teach="Network sends, deletes, and pushes carry a distinct look in the thread before you approve them."
        >
          <span className="prov-state">every mode</span>
        </SettingRow>
      </SetGroup>

      <CascadeNote>
        A permission prompt allows once, this turn or this session; it saves nothing. Rules saved earlier are
        remembered <b>per project</b>. Open the Project scope to see and remove them.
        {codex && (
          <>
            {' '}
            Codex’s earlier “Allow always everywhere” rules live in ~/.codex/rules/default.rules, for every
            project. Remove them there; new Codex threads pick that up after the app restarts.
          </>
        )}
      </CascadeNote>
    </>
  )
}
