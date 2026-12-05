// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { McpServerView } from '@shared/protocol'
import { useStore } from '../../store'

const api = window.api

interface RosterRead {
  projectId: string
  servers: McpServerView[]
}

export function useCodexRoster(projectId: string | undefined, active: boolean): McpServerView[] | null {
  const ready = useStore((s) => s.engineAuth.codex?.state === 'ready')
  const readable = active && ready && !!projectId
  const [read, setRead] = useState<RosterRead | null>(null)
  useEffect(() => {
    if (!readable || !projectId) return
    let cancelled = false
    api.codexMcpRoster(projectId).then(
      (roster) => {
        if (!cancelled) setRead(roster ? { projectId, servers: roster.servers } : null)
      },
      () => {
        if (!cancelled) setRead(null)
      }
    )
    return () => {
      cancelled = true
    }
  }, [projectId, readable])
  return readable && read?.projectId === projectId ? read.servers : null
}
