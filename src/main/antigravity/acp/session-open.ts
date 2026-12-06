// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionMode } from '@shared/protocol'
import type { McpServerSpec } from '../step-types'
import type { AcpMeta } from './record'
import type { AgyProfile } from './agy-profile'
import { stdioCommands, toAcpMcpServers, type McpWireOptions } from './mcp-servers'
import { ModeTable } from './modes'
import type { AcpConnection } from './wire/connection'
import { isResourceNotFound } from './wire/rpc-error'
import type { NewSessionParams, SessionState } from './wire/types'

export interface SessionSettings {
  model?: string | undefined
  thoughtLevel?: string | undefined
}

export interface OpenRequest {
  cwd: string
  dirs: string[]
  specs: McpServerSpec[]
  where: McpWireOptions['where']
  settings: SessionSettings
  mode: PermissionMode
  signal?: AbortSignal | undefined
}

export interface OpenedAcpSession {
  acpSessionId: string
  modes: ModeTable
  skippedHttp: string[]
  mcpCommands: string[]
  resumed: boolean
}

export const takesDirectories = (conn: Pick<AcpConnection, 'caps'>): boolean => !!conn.caps.sessionCapabilities?.additionalDirectories

export function sessionParams(conn: Pick<AcpConnection, 'caps'>, profile: AgyProfile, req: OpenRequest): { params: NewSessionParams; skippedHttp: string[]; mcpCommands: string[] } {
  const { servers, skippedHttp } = toAcpMcpServers(req.specs, { http: profile.mcpHttp, where: req.where })
  const params: NewSessionParams = { cwd: req.cwd, mcpServers: servers, ...(req.dirs.length && takesDirectories(conn) ? { additionalDirectories: req.dirs } : {}) }
  return { params, skippedHttp, mcpCommands: stdioCommands(servers) }
}

export async function openAcpSession(conn: AcpConnection, profile: AgyProfile, meta: AcpMeta | undefined, req: OpenRequest): Promise<OpenedAcpSession> {
  const { params, skippedHttp, mcpCommands } = sessionParams(conn, profile, req)
  const stored = await resumeStored(conn, profile, { ...params, sessionId: meta?.acpSessionId }, req.signal)
  const fresh = stored ? undefined : await conn.request<SessionState & { sessionId: string }>('session/new', params, req.signal)
  const state = stored?.state ?? fresh
  const acpSessionId = stored?.sessionId ?? fresh?.sessionId ?? ''
  const modes = new ModeTable(profile, state ?? {})
  await applySettings(conn, acpSessionId, modes, req)
  return { acpSessionId, modes, skippedHttp, mcpCommands, resumed: stored !== undefined }
}

export async function applySettings(conn: AcpConnection, sessionId: string, modes: ModeTable, req: Pick<OpenRequest, 'settings' | 'mode' | 'signal'>): Promise<void> {
  await modes.configure(conn, sessionId, ['model', req.settings.model], req.signal)
  await modes.configure(conn, sessionId, ['thought_level', req.settings.thoughtLevel], req.signal)
  await modes.apply(conn, sessionId, req.mode, req.signal)
}

async function resumeStored(conn: AcpConnection, profile: AgyProfile, stored: NewSessionParams & { sessionId: string | undefined }, signal: AbortSignal | undefined): Promise<{ sessionId: string; state: SessionState } | undefined> {
  const { sessionId } = stored
  if (!sessionId || profile.resume === 'none') return undefined
  try {
    if (profile.resume === 'resume') return { sessionId, state: await conn.request<SessionState>('session/resume', stored, signal) }
    conn.gateUpdates(false)
    try {
      return { sessionId, state: await conn.request<SessionState>('session/load', stored, signal) }
    } finally {
      conn.gateUpdates(true)
    }
  } catch (err) {
    if (isResourceNotFound(err)) return undefined
    throw err
  }
}
