// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type {
  AgentEngine,
  McpAuthOutcome,
  McpConfigScope,
  McpRoster,
  McpServerState,
  McpServerStatus,
  McpServerView
} from '@shared/protocol'
import { useStore } from '../../store'
import { trace } from '../lib/trace'

const log = trace('mcp')
const api = window.api

export interface RowLocal {
  state?: McpServerState
  tools?: number
  testing?: boolean
  signing?: boolean
  signedIn?: boolean
  terminal?: string
  error?: string
  decided?: boolean
  removed?: boolean
  failed?: boolean
}

function keptAcrossRead(l: RowLocal): RowLocal | null {
  if (l.signing) return l
  const kept: RowLocal = { ...(l.decided ? { decided: true } : {}), ...(l.removed ? { removed: true } : {}) }
  return Object.keys(kept).length ? kept : null
}

const TESTED: Record<McpServerStatus['status'], McpServerState> = {
  connected: 'connected',
  failed: 'failed',
  'needs-auth': 'needs-auth',
  pending: 'starting',
  disabled: 'disabled'
}

const signedIn = new Set<string>()
const signedInKey = (engine: AgentEngine, name: string): string => `${engine}:${name}`

const scopeOf = (row: McpServerView): McpConfigScope => row.source as McpConfigScope

export function useMcpRoster(projectId: string, sessionId: string | undefined) {
  const [roster, setRoster] = useState<McpRoster | null>(null)
  const [readAt, setReadAt] = useState(0)
  const [reading, setReading] = useState(true)
  const [readFailed, setReadFailed] = useState(false)
  const [local, setLocal] = useState<Record<string, RowLocal>>({})

  const patch = (name: string, next: RowLocal | null): void =>
    setLocal((prev) => {
      const rest = { ...prev }
      if (next) rest[name] = { ...prev[name], ...next }
      else delete rest[name]
      return rest
    })

  const read = (): Promise<void> => {
    setReading(true)
    return api.mcpRoster(projectId, sessionId).then(
      (r) => {
        setRoster(r)
        setReadAt(Date.now())
        setReading(false)
        setReadFailed(false)
        setLocal((prev) =>
          Object.fromEntries(Object.entries(prev).flatMap(([name, l]) => {
            const kept = keptAcrossRead(l)
            return kept ? [[name, kept]] : []
          }))
        )
      },
      (err: unknown) => {
        log.warn('roster-failed', { projectId, err: String(err) })
        setReading(false)
        setReadFailed(true)
      }
    )
  }

  useEffect(() => {
    setLocal({})
    setRoster(null)
    void read()
  }, [projectId, sessionId])

  const rev = useStore((s) => s.mcpRosterRev)
  const pushes = !!roster?.capabilities.pushesStatus
  useEffect(() => {
    if (!pushes || rev === 0) return
    api.mcpRoster(projectId, sessionId, 'cached').then(setRoster, (err: unknown) => log.warn('roster-push-read-failed', { projectId, err: String(err) }))
  }, [rev, pushes, projectId, sessionId])

  const engine = roster?.engine ?? 'claude'
  const deps: RowDeps = { projectId, sessionId, engine, local, patch, setLocal, read }

  const rowLocal = (row: McpServerView): RowLocal => ({
    ...(signedIn.has(signedInKey(engine, row.name)) ? { signedIn: true } : {}),
    ...local[row.name]
  })

  return {
    roster,
    readAt,
    reading,
    readFailed,
    read,
    rowLocal,
    ...writeActions(deps),
    ...signInActions(deps)
  }
}

interface RowDeps {
  projectId: string
  sessionId: string | undefined
  engine: AgentEngine
  local: Record<string, RowLocal>
  patch: (name: string, next: RowLocal | null) => void
  setLocal: (update: (prev: Record<string, RowLocal>) => Record<string, RowLocal>) => void
  read: () => Promise<void>
}

function writeActions({ projectId, sessionId, local, patch, setLocal, read }: RowDeps) {
  const writeFailed = (name: string) => (err: unknown) => {
    log.error('write-failed', { name, err: String(err) })
    patch(name, { failed: true })
  }
  const toggle = (row: McpServerView, on: boolean): void => {
    log('toggle', { name: row.name, enabled: on })
    const was = local[row.name]
    patch(row.name, { state: on ? 'not-running' : 'disabled', decided: on, failed: false })
    api.setProjectMcpServerEnabled(projectId, row.name, on, sessionId).catch((err: unknown) => {
      setLocal((prev) => ({ ...prev, [row.name]: { ...was, failed: true } }))
      log.error('write-failed', { name: row.name, err: String(err) })
    })
  }
  const test = (row: McpServerView): void => {
    log('test', { name: row.name })
    patch(row.name, { testing: true })
    api.testMcpServer(projectId, scopeOf(row), row.name).then((res) =>
      patch(row.name, { testing: false, state: TESTED[res.status], tools: res.tools?.length ?? 0, error: res.error ?? '' })
    )
  }
  const decide = (row: McpServerView, approved: boolean): void => {
    log('approval', { name: row.name, approved })
    api.setMcpServerApproval(projectId, row.name, approved).then(() => {
      patch(row.name, { decided: approved, failed: false })
      void read()
    }, writeFailed(row.name))
  }
  const remove = (row: McpServerView): void => {
    log('remove', { name: row.name, scope: row.source })
    api.removeMcpServer(projectId, scopeOf(row), row.name).then(() => {
      patch(row.name, { removed: true, failed: false })
      void read()
    }, writeFailed(row.name))
  }
  return { toggle, test, decide, remove }
}

const signedInOutcome = (out: McpAuthOutcome): RowLocal =>
  out.kind === 'signed-in'
    ? { signing: false, state: 'connected' }
    : out.kind === 'use-terminal'
      ? { signing: false, terminal: out.command }
      : { signing: false, error: out.kind === 'failed' ? out.error : '' }

function signInActions({ projectId, sessionId, engine, patch, setLocal }: RowDeps) {
  const signIn = (row: McpServerView): void => {
    log('sign-in', { name: row.name })
    patch(row.name, { signing: true, error: '', terminal: '' })
    api.signInMcpServer(projectId, row.name, sessionId).then((out) =>
      setLocal((prev) => {
        if (!prev[row.name]?.signing) return prev
        if (out.kind === 'signed-in') signedIn.add(signedInKey(engine, row.name))
        return { ...prev, [row.name]: { ...prev[row.name], ...signedInOutcome(out) } }
      })
    )
  }
  const cancelSignIn = (row: McpServerView): void => patch(row.name, { signing: false })
  const signOut = (row: McpServerView): void => {
    log('sign-out', { name: row.name })
    api.signOutMcpServer(projectId, row.name).then((out) => {
      signedIn.delete(signedInKey(engine, row.name))
      patch(row.name, out.kind === 'use-terminal' ? { terminal: out.command } : { state: 'needs-auth' })
    })
  }
  return { signIn, cancelSignIn, signOut }
}

export type McpRosterState = ReturnType<typeof useMcpRoster>
