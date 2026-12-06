// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useState } from 'react'
import { useStore } from '../../store'
import { offeredExternal } from '../composer/engine-models'
import type { Project, ProjectAutomation, ProjectConfigEntry } from '@shared/protocol'
import { trace } from '../lib/trace'
import { SetEmpty } from './controls'
import { FactDot } from '../lib/FactDot'
import { EngLbl, ToolLbl } from './engine-controls'
import { groupHooks } from './hook-registry'
import { ClaudeMcpGroup, CodexMcpGroup } from './ToolsMcpGroups'

const api = window.api
const log = trace('settings')

const HOOKS_TEACH = 'What runs automatically. Edit it at the source — the app never hides an automation it will obey.'

function HooksGroup({ auto, onOpen, settingsPath }: { auto: ProjectAutomation | null; onOpen: (path: string) => void; settingsPath: string }) {
  const grouped = groupHooks(auto?.hooks ?? [])
  const hooks = [...grouped.configured, ...grouped.unknown].flatMap((g) => g.hooks)
  return (
    <>
      <ToolLbl label="Hooks" source=".claude/settings.json" title={HOOKS_TEACH}>
        {hooks.length > 0 && (
          <button type="button" className="reset-link" onClick={() => onOpen(settingsPath)}>
            Open ↗
          </button>
        )}
      </ToolLbl>
      {auto && hooks.length === 0 && (
        <SetEmpty />
      )}
      {hooks.map((h, i) => (
        <div className="set-row cfg-row" key={`${h.event}:${h.matcher}:${i}`}>
          <div className="info">
            <b>
              {h.event}
              <FactDot />
              {h.matcher || 'any tool'}
            </b>
            <span>runs {h.command}</span>
          </div>
        </div>
      ))}
    </>
  )
}

function CommandsGroup({
  entries,
  loaded,
  onOpen,
  onScaffold
}: {
  entries: ProjectConfigEntry[]
  loaded: boolean
  onOpen: (path: string) => void
  onScaffold: (kind: 'command' | 'agent') => void
}) {
  const [picking, setPicking] = useState(false)
  const pick = (kind: 'command' | 'agent'): void => {
    setPicking(false)
    onScaffold(kind)
  }
  return (
    <>
      <ToolLbl label="Commands & agents" source=".claude/">
        {picking ? (
          <span style={{ marginLeft: 'auto', display: 'inline-flex' }}>
            <button type="button" className="reset-link" onClick={() => pick('command')}>
              Command ↗
            </button>
            <FactDot />
            <button type="button" className="reset-link" onClick={() => pick('agent')}>
              Agent ↗
            </button>
          </span>
        ) : (
          <button type="button" className="reset-link" data-tip="Create and open" onClick={() => setPicking(true)}>
            New ↗
          </button>
        )}
      </ToolLbl>
      {loaded && entries.length === 0 && (
        <SetEmpty />
      )}
      {entries.map((e) => (
        <div className="set-row cfg-row" key={e.path}>
          <div className="info">
            <b>{e.name}</b>
            <span>
              {e.kind}
              {e.description && (
                <>
                  <FactDot />
                  {e.description}
                </>
              )}
            </span>
          </div>
          <div className="ctl">
            <button type="button" className="reset-link" data-tip={`Open ${e.relPath}`} onClick={() => onOpen(e.path)}>
              Open ↗
            </button>
          </div>
        </div>
      ))}
    </>
  )
}

export function ProjectToolsPanel({ project, active }: { project: Project; active: boolean }) {
  const codex = useStore((s) => offeredExternal(s).includes('codex'))
  const [auto, setAuto] = useState<ProjectAutomation | null>(null)

  const read = useCallback((): (() => void) => {
    let cancelled = false
    api.getProjectAutomation(project.id).then((a) => {
      if (!cancelled) setAuto(a)
    })
    return () => {
      cancelled = true
    }
  }, [project.id])

  useEffect(read, [read])

  const open = (path: string): void => {
    log('openConfigFile', { projectId: project.id, path })
    void api.openConfigFile(project.id, path)
  }

  const scaffold = (kind: 'command' | 'agent'): void => {
    log('scaffoldConfigEntry', { projectId: project.id, kind })
    api.scaffoldConfigEntry(project.id, kind).then((path) => {
      open(path)
      read()
    })
  }

  return (
    <>
      {codex && <EngLbl engine="claude" />}
      <ClaudeMcpGroup project={project} active={active} />
      <HooksGroup auto={auto} onOpen={open} settingsPath={`${project.path}/.claude/settings.json`} />
      <CommandsGroup
        entries={[...(auto?.commands ?? []), ...(auto?.agents ?? [])]}
        loaded={auto !== null}
        onOpen={open}
        onScaffold={scaffold}
      />
      {codex && (
        <>
          <EngLbl engine="codex" />
          <CodexMcpGroup project={project} active={active} />
        </>
      )}
    </>
  )
}
