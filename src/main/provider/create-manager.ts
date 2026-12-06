// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { join } from 'node:path'
import type { SettingsStore } from '../ports'
import { ProviderKeyStore } from './keys'
import { safeStorageCipher } from './cipher'
import { ProviderManager } from './manager'

export function createProviderKeys(): ProviderKeyStore {
  return new ProviderKeyStore(join(app.getPath('userData'), 'provider-keys.json'), safeStorageCipher())
}

export function createProviderManager(settings: SettingsStore, keys: ProviderKeyStore): ProviderManager {
  return new ProviderManager({
    getSettings: () => settings.getSettings(),
    saveSettings: (patch) => settings.saveSettings(patch),
    keys
  })
}
