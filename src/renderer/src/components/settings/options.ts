// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionMode, ThemePref, ThinkingMode } from '@shared/protocol'
import type { SettingsTab } from '../../store/types'

export const THEMES: { value: ThemePref; label: string }[] = [
  { value: 'dark', label: 'Ink' },
  { value: 'light', label: 'Drafting paper' },
  { value: 'system', label: 'System' }
]

export const MODE_OPTIONS: { value: PermissionMode; label: string }[] = [
  { value: 'default', label: 'Ask permissions' },
  { value: 'acceptEdits', label: 'Accept edits automatically' },
  { value: 'plan', label: 'Plan mode (no changes)' },
  { value: 'auto', label: 'Auto (asks on risky calls)' },
  { value: 'bypass', label: 'Bypass permissions (skip all prompts)' }
]

export const EFFORT_OPTIONS: { value: ThinkingMode; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'extra', label: 'Extra' }
]

const RUN_SCOPED_LABEL: Partial<Record<ThinkingMode, string>> = { max: 'Max', ultra: 'Ultra' }

export const modeLabel = (m: PermissionMode): string =>
  MODE_OPTIONS.find((o) => o.value === m)?.label ?? m
export const effortLabel = (t: ThinkingMode): string =>
  EFFORT_OPTIONS.find((o) => o.value === t)?.label ?? RUN_SCOPED_LABEL[t] ?? t

export const TAB_TITLE: Record<SettingsTab, string> = {
  general: 'General',
  engines: 'Engines',
  claude: 'Claude',
  codex: 'Codex',
  antigravity: 'Antigravity',
  permissions: 'Permissions',
  skillsapp: 'Skills',
  shortcuts: 'Shortcuts',
  privacy: 'Privacy',
  project: 'General',
  projpermissions: 'Permissions',
  projinstructions: 'Instructions',
  projtools: 'Tools',
  skillsproj: 'Skills',
  browserproj: 'Browser',
  archivedproj: 'Archived sessions'
}

export const APP_TABS: SettingsTab[] = [
  'general',
  'privacy',
  'engines',
  'claude',
  'codex',
  'antigravity',
  'permissions',
  'skillsapp',
  'shortcuts'
]
export const PROJECT_TABS: SettingsTab[] = [
  'project',
  'projpermissions',
  'projinstructions',
  'projtools',
  'skillsproj',
  'browserproj',
  'archivedproj'
]

export const SANDBOX_UNSAVED = 'Couldn’t save to .claude/settings.local.json'
