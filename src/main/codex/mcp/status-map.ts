// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { isRecord } from '../approval-facts'
import type { ConfigLayer } from '../server/protocol/v2/ConfigLayer'
import type { McpServerStatus } from '../server/protocol/v2/McpServerStatus'
import type { McpServerStatusUpdatedNotification } from '../server/protocol/v2/McpServerStatusUpdatedNotification'

export type CodexMcpStatus = 'not-running' | 'starting' | 'connected' | 'needs-auth' | 'failed' | 'disabled' | 'unknown'
export type CodexMcpOrigin = 'user' | 'project' | 'managed' | 'plugin' | 'unknown'
export type StartupPush = Pick<McpServerStatusUpdatedNotification, 'status' | 'error' | 'failureReason'>
export interface StatusReading { status: CodexMcpStatus; error?: string }

type Runtime = NonNullable<McpServerStatus['runtimeStatus']>
const RUNTIME: Record<Runtime, CodexMcpStatus> = {
  notStarted: 'not-running', starting: 'starting', connected: 'connected', authenticationRequired: 'needs-auth', failed: 'failed', cancelled: 'failed', disabled: 'disabled'
}
const PUSHED: Record<StartupPush['status'], CodexMcpStatus> = { starting: 'starting', ready: 'connected', failed: 'failed', cancelled: 'failed' }
const MANAGED = new Set(['system', 'mdm', 'enterpriseManaged', 'legacyManagedConfigTomlFromFile', 'legacyManagedConfigTomlFromMdm'])

const reading = (status: CodexMcpStatus, error: string | null | undefined): StatusReading => (error ? { status, error } : { status })

function needsAuth(listed: McpServerStatus | undefined, push: StartupPush | undefined): boolean {
  if (push?.failureReason === 'reauthenticationRequired') return true
  if (push?.status === 'starting' || push?.status === 'ready') return false
  if (listed?.runtimeStatus === 'authenticationRequired') return true
  return listed?.authStatus === 'notLoggedIn' && listed.httpOrigin !== null && listed.runtimeStatus !== 'connected'
}

export function statusOf(listed: McpServerStatus | undefined, push: StartupPush | undefined): StatusReading {
  if (listed?.runtimeStatus === 'disabled') return { status: 'disabled' }
  if (needsAuth(listed, push)) return { status: 'needs-auth' }
  if (push) return reading(PUSHED[push.status], push.status === 'cancelled' ? 'cancelled' : push.error)
  const runtime = listed?.runtimeStatus
  if (runtime) return reading(RUNTIME[runtime], runtime === 'cancelled' ? 'cancelled' : null)
  return reading(listed?.toolsError ? 'failed' : 'not-running', listed?.toolsError)
}

export function serverTables(config: unknown): Record<string, unknown> {
  const servers = isRecord(config) ? config.mcp_servers : undefined
  return isRecord(servers) ? servers : {}
}

export function originOf(layers: readonly ConfigLayer[], name: string): CodexMcpOrigin {
  const defining = layers.filter((l) => (l.name.type === 'project' || !l.disabledReason) && isRecord(serverTables(l.config)[name])).map((l) => l.name.type)
  if (defining.includes('project')) return 'project'
  if (defining.some((type) => MANAGED.has(type))) return 'managed'
  return defining.includes('user') ? 'user' : 'unknown'
}
