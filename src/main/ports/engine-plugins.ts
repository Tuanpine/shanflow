// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PluginCatalog, PluginInstalled, PluginRoster } from '@shared/protocol'

export interface EnginePlugins {
  roster(cwd: string): Promise<PluginRoster>
  catalog(cwd: string): Promise<PluginCatalog>
  setEnabled(cwd: string, id: string, enabled: boolean): Promise<void>
  install(cwd: string, id: string): Promise<PluginInstalled>
  uninstall(cwd: string, id: string): Promise<void>
  trustHooks(cwd: string, id: string): Promise<void>
}
