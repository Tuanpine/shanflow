// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { useStore } from '../../store'
import { engineChanged, pluginsOn, rosterOf, type PluginRead } from '../../store/slices/plugins'
import { CHANGED_TIP } from '../plugins/plugin-copy'
import { usePluginRead } from '../plugins/usePluginRoster'

function line(read: PluginRead | undefined): string {
  if (!read) return ''
  const roster = rosterOf(read)
  if (!roster) return 'Couldn’t load'
  return roster.marketplaces.some((m) => m.plugins.length > 0) ? `${pluginsOn(roster)} on` : 'None yet'
}

export function PluginsRow({ engine, projectId, active }: { engine: AgentEngine; projectId: string | undefined; active: boolean }) {
  const openPlugins = useStore((s) => s.openPlugins)
  const changed = useStore((s) => engineChanged(s.pluginChanges, engine))
  const read = usePluginRead(engine, projectId, active)
  return (
    <div className="set-row cfg-row">
      <div className="info">
        <span className="lbl-row">
          <b>Plugins</b>
          {changed && (
            <span className="plg-tag" data-tip={CHANGED_TIP}>
              new sessions
            </span>
          )}
        </span>
        <span>{line(read)}</span>
      </div>
      <div className="ctl">
        <button type="button" className="btn sm" data-tip={`${ENGINE_NAME[engine]}’s plugins`} onClick={() => openPlugins({ engine, back: engine })}>
          Open ↗
        </button>
      </div>
    </div>
  )
}
