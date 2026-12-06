// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import type { SettingsTab } from '../../store/types'
import { ENGINE_MARK } from '../icons/engine'
import { TAB_TITLE } from './options'
import { useEngineStatus } from './EngineStatus'

const ENGINE_TAB: Partial<Record<SettingsTab, AgentEngine>> = { claude: 'claude', codex: 'codex', antigravity: 'antigravity' }

function NavWarn({ engine }: { engine: AgentEngine }) {
  const { warn } = useEngineStatus(engine)
  const what = `${ENGINE_NAME[engine]} is signed out`
  return warn ? <span className="nav-warn" role="img" aria-label={what} data-tip={what} /> : null
}

export function SettingsNav({
  tabs,
  activeTab,
  onTab,
  archivedCount
}: {
  tabs: SettingsTab[]
  activeTab: SettingsTab
  onTab: (t: SettingsTab) => void
  archivedCount: number
}) {
  return (
    <>
      {tabs.map((t) => {
        const engine = ENGINE_TAB[t]
        const Mark = engine && ENGINE_MARK[engine]
        return (
          <button
            key={t}
            className={`nav-row${engine ? ' nav-sub' : ''}${activeTab === t ? ' here' : ''}`}
            aria-current={activeTab === t ? 'true' : undefined}
            onClick={() => onTab(t)}
          >
            {Mark && <Mark aria-hidden />}
            {TAB_TITLE[t]}
            {engine && <NavWarn engine={engine} />}
            {t === 'archivedproj' && archivedCount > 0 && <span className="nav-count">{archivedCount}</span>}
          </button>
        )
      })}
    </>
  )
}
