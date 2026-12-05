// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { McpServerFull, McpServerStatus } from '@shared/protocol'
import { mcpDotState, type McpDot } from '@shared/mcp'
import { SetEmpty } from './controls'

const api = window.api

const STATE_TEXT: Record<McpDot, string> = {
  off: 'Off',
  connected: 'Connected',
  failed: 'Failed to connect',
  'needs-auth': 'Needs sign-in',
  connecting: 'Connecting…',
  neutral: 'Configured'
}

export function McpSummary({
  projectId,
  scope,
  active
}: {
  projectId: string
  scope: 'user' | 'project'
  active: boolean
}) {
  const [servers, setServers] = useState<McpServerFull[]>([])
  const [status, setStatus] = useState<Record<string, McpServerStatus['status']>>({})
  const [probing, setProbing] = useState(true)

  useEffect(() => {
    let stale = false
    api.listMcpServerConfigs(projectId).then((list) => {
      if (!stale) setServers(list.filter((s) => s.scope === scope))
    })
    return () => {
      stale = true
    }
  }, [projectId, scope])

  useEffect(() => {
    if (!active) return
    let stale = false
    setProbing(true)
    api
      .mcpProbe(projectId)
      .then((list) => {
        if (!stale) setStatus(Object.fromEntries(list.map((s) => [s.name, s.status])))
      })
      .catch(() => {})
      .finally(() => {
        if (!stale) setProbing(false)
      })
    return () => {
      stale = true
    }
  }, [projectId, active])

  if (servers.length === 0)
    return <SetEmpty />

  return (
    <>
      {servers.map((s) => {
        const dot: McpDot =
          !s.projectDisabled && probing ? 'connecting' : mcpDotState(s.projectDisabled, status[s.name])
        const remote = s.config.type === 'http' || s.config.type === 'sse'
        return (
          <div className="set-row cfg-row" key={`${s.scope}:${s.name}`}>
            <div className="info">
              <b>
                {s.name}
                <span className="tt">{s.config.type}</span>
                {remote && <span className="egress">leaves your machine</span>}
              </b>
              {s.config.description && <span>{s.config.description}</span>}
            </div>
            <div className="ctl">
              <span className="prov-state">{STATE_TEXT[dot]}</span>
            </div>
          </div>
        )
      })}
    </>
  )
}
