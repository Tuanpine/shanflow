// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SandboxEdit, SandboxMode, SandboxState } from '@shared/protocol'
import type { SandboxSources } from '../ports'
import { editLocalSettings } from './local-settings'

export function sandboxStateOf({ effective: box = {}, pinned }: SandboxSources): SandboxState {
  const mode: SandboxMode = !box.enabled ? 'disabled' : box.autoAllowBashIfSandboxed === false ? 'regular' : 'auto-allow'
  return { mode, fallback: box.allowUnsandboxedCommands !== false, excluded: box.excludedCommands ?? [], locked: pinned }
}

const MODE_KEYS: Record<SandboxMode, Record<string, boolean>> = {
  'auto-allow': { enabled: true, autoAllowBashIfSandboxed: true },
  regular: { enabled: true, autoAllowBashIfSandboxed: false },
  disabled: { enabled: false, autoAllowBashIfSandboxed: false }
}

const asRecord = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

export function editSandbox(projectPath: string, edit: SandboxEdit): void {
  editLocalSettings(projectPath, (settings) => {
    const box = asRecord(settings.sandbox)
    const excluded = Array.isArray(box.excludedCommands) ? (box.excludedCommands as unknown[]) : []
    const pattern = edit.exclude?.trim()
    settings.sandbox = {
      ...box,
      ...(edit.mode ? MODE_KEYS[edit.mode] : {}),
      ...(edit.fallback !== undefined ? { allowUnsandboxedCommands: edit.fallback } : {}),
      ...(pattern && !excluded.includes(pattern) ? { excludedCommands: [...excluded, pattern] } : {})
    }
  })
}
