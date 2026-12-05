// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AppSettings, OptionPatch, Project, Session } from '@shared/protocol'

export interface SettingsStore {
  getSettings(): AppSettings
  saveSettings(partial: Partial<AppSettings>): AppSettings
  saveProjectSettings(projectId: string, patch: OptionPatch): Project | undefined
  saveSessionOptions(sessionId: string, patch: OptionPatch): Session | undefined
  getEphemeralEffort(sessionId: string): 'max' | 'ultra' | undefined
  saveDynamicWorkflows(projectId: string, value: 'on' | 'off' | null): Project | undefined
}
