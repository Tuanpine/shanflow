// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
import type { PluginsTarget } from '../../store/slices/plugins'

export function PluginSource({ engine, focus, onOpen }: { engine: AgentEngine; focus: string; onOpen(target: PluginsTarget): void }) {
  return (
    <>
      From the plugin{' '}
      <button type="button" className="mcp-plugin-lnk" data-tip="Open in Plugins" onClick={() => onOpen({ engine, focus })}>
        {focus.split('@')[0]} ↗
      </button>
    </>
  )
}
