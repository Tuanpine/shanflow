// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { SandboxEdit, SandboxMode, SandboxState } from '@shared/protocol'
import { useStore } from '../../store'
import { trace } from '../lib/trace'
import { SettingRow, Switch } from './controls'
import { SANDBOX_UNSAVED } from './options'

const api = window.api
const log = trace('settings')

const MODES: { value: SandboxMode; label: string }[] = [
  { value: 'disabled', label: 'Off' },
  { value: 'regular', label: 'On' },
  { value: 'auto-allow', label: 'On, commands run unasked' }
]

const TEACH =
  'Claude’s commands run walled off: they write only inside the project, and reaching a new host asks you first. Saved in .claude/settings.local.json, where Claude Code’s own /sandbox saves it.'
const AUTO = 'A sandboxed command runs without asking, even in Ask mode.'
const LOCKED = 'Your organization’s settings decide this.'
const FALLBACK_TEACH = 'A command the sandbox blocks may run again outside it. It asks first.'
const EXCLUDED_TEACH = 'These always run outside the sandbox. Add one with /sandbox exclude "pattern".'

export function SandboxRows({ projectId }: { projectId: string }) {
  const [box, setBox] = useState<SandboxState | null>(null)
  useEffect(() => {
    let live = true
    void api.getSandboxSettings(projectId).then((s) => live && setBox(s))
    return () => {
      live = false
    }
  }, [projectId])
  if (!box) return null

  const edit = (e: SandboxEdit): void => {
    log('write', { scope: 'project', key: 'sandbox', ...e })
    api.setSandboxSettings(projectId, e).then(setBox, () => useStore.getState().flashHint(SANDBOX_UNSAVED, 4000))
  }
  const on = box.mode !== 'disabled'
  const note = box.locked ? LOCKED : box.mode === 'auto-allow' ? AUTO : undefined
  return (
    <>
      <SettingRow label="Sandbox" teach={TEACH} {...(note ? { consq: note } : {})}>
        <select
          className="cascade-pick"
          aria-label="Sandbox"
          value={box.mode}
          disabled={box.locked}
          onChange={(e) => edit({ mode: e.target.value as SandboxMode })}
        >
          {MODES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </SettingRow>
      {on && (
        <SettingRow label="Fall back outside the sandbox" teach={FALLBACK_TEACH}>
          <Switch ariaLabel="Fall back outside the sandbox" on={box.fallback} disabled={box.locked} onChange={(v) => edit({ fallback: v })} />
        </SettingRow>
      )}
      {on && box.excluded.length > 0 && (
        <SettingRow label="Run outside the sandbox" teach={EXCLUDED_TEACH} consq={box.excluded.join(', ')} />
      )}
    </>
  )
}
