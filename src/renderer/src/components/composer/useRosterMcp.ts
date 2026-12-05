// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { EngineScope, McpRoster, McpServerState, McpServerView } from '@shared/protocol'
import { useStore } from '../../store'
import { trace } from '../lib/trace'
import type { NewView } from './useSessionMcp'

const log = trace('composer')

type Connect = 'connecting' | 'connected' | { error: string }

export function useRosterMcp(open: boolean, newView?: NewView) {
  const sessionId = useStore((s) => s.activeId)
  const projectId = useStore((s) => newView?.projectId ?? s.sessions.find((x) => x.id === s.activeId)?.projectId)
  const scope: EngineScope | null = newView ? { engine: newView.engine, projectId: newView.projectId } : sessionId
  const key = newView ? `${newView.engine}:${newView.projectId}` : sessionId
  const rev = useStore((s) => (open ? s.mcpRosterRev : 0))
  const [roster, setRoster] = useState<McpRoster | null>(null)
  const [readFailed, setReadFailed] = useState(false)
  const [flipped, setFlipped] = useState<Record<string, boolean>>({})
  const [unsaved, setUnsaved] = useState<string | null>(null)
  const [connect, setConnect] = useState<Record<string, Connect>>({})

  useEffect(() => {
    setRoster(null)
    setFlipped({})
    setUnsaved(null)
    setConnect({})
  }, [key])

  useEffect(() => {
    if (!open || !projectId || !scope) return
    let stale = false
    window.api.mcpRoster(projectId, scope, 'cached').then(
      (read) => {
        if (stale) return
        setRoster(read)
        setReadFailed(false)
        setFlipped({})
      },
      (err: unknown) => {
        log.warn('mcp-roster-failed', { key, err: String(err) })
        if (!stale) setReadFailed(true)
      }
    )
    return () => {
      stale = true
    }
  }, [open, projectId, key, rev])

  const servers = roster?.servers.filter((s) => s.source !== 'agent') ?? []
  const isOn = (row: McpServerView): boolean => flipped[row.name] ?? (row.disabledBy === undefined && row.state !== 'disabled')
  const stateOf = (row: McpServerView): McpServerState => (connect[row.name] === 'connected' ? 'connected' : row.state)

  const toggle = (row: McpServerView): void => {
    if (!projectId || !scope) return
    const next = !isOn(row)
    log('mcp-toggle', { name: row.name, enabled: next, key })
    setUnsaved(null)
    setFlipped((prev) => ({ ...prev, [row.name]: next }))
    window.api.setProjectMcpServerEnabled(projectId, row.name, next, scope).catch((err: unknown) => {
      log.error('mcp-toggle-failed', { name: row.name, err: String(err) })
      setFlipped((prev) => {
        const rest = { ...prev }
        delete rest[row.name]
        return rest
      })
      setUnsaved(row.name)
    })
  }

  const signIn = (row: McpServerView): void => {
    if (!projectId || !scope) return
    log('mcp-connect', { name: row.name, key })
    setConnect((prev) => ({ ...prev, [row.name]: 'connecting' }))
    window.api.signInMcpServer(projectId, row.name, scope).then((out) =>
      setConnect((prev) => ({ ...prev, [row.name]: out.kind === 'signed-in' ? 'connected' : { error: out.kind === 'failed' ? out.error : '' } }))
    )
  }

  return {
    atStart: !!newView,
    roster,
    readFailed,
    servers,
    isOn,
    stateOf,
    connect,
    unsaved,
    toggle,
    signIn,
    on: servers.filter(isOn).length,
    failed: newView ? 0 : servers.filter((s) => isOn(s) && stateOf(s) === 'failed').length
  }
}

export type RosterMcp = ReturnType<typeof useRosterMcp>
