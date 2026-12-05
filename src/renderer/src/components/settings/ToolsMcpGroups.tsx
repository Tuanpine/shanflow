// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Project } from '@shared/protocol'
import { useStore } from '../../store'
import { trace } from '../lib/trace'
import { SetEmpty } from './controls'
import { ToolLbl } from './engine-controls'
import { McpSummary } from './McpSummary'
import { useCodexRoster } from './useCodexRoster'

const api = window.api
const log = trace('settings')

export function ClaudeMcpGroup({ project, active }: { project: Project; active: boolean }) {
  const openMcp = useStore((s) => s.openMcp)
  return (
    <>
      <ToolLbl label="MCP servers" source=".mcp.json">
        <button type="button" className="reset-link" onClick={() => openMcp()}>
          Manage ↗
        </button>
      </ToolLbl>
      <McpSummary projectId={project.id} scope="project" active={active} />
    </>
  )
}

export function CodexMcpGroup({ project, active }: { project: Project; active: boolean }) {
  const roster = useCodexRoster(project.id, active)
  const servers = roster?.filter((s) => s.source === 'project')
  const source = `${project.path}/.codex/config.toml`
  return (
    <>
      <ToolLbl label="MCP servers" source=".codex/config.toml">
        {!!servers?.length && (
          <button
            type="button"
            className="reset-link"
            onClick={() => {
              log('openConfigFile', { projectId: project.id, path: source })
              void api.openConfigFile(project.id, source)
            }}
          >
            Open ↗
          </button>
        )}
      </ToolLbl>
      {servers?.length === 0 && (
        <SetEmpty />
      )}
      {servers?.map((s) => (
        <div className="set-row cfg-row" key={s.name}>
          <div className="info">
            <b>
              {s.name}
              <span className="tt">{s.transport}</span>
            </b>
          </div>
          <div className="ctl">
            <span className="prov-state" data-tip="Set in the project’s Codex settings">
              Always on
            </span>
          </div>
        </div>
      ))}
    </>
  )
}
