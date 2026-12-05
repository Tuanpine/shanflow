// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Query } from '@anthropic-ai/claude-agent-sdk'
import type { McpAuthCleared, McpAuthStart } from '../ports'

interface PrivateMcpAuth {
  mcpAuthenticate?(name: string): Promise<unknown>
  mcpClearAuth?(name: string): Promise<unknown>
}

function toAuthStart(raw: unknown): McpAuthStart {
  const r = (raw ?? {}) as { authUrl?: unknown; callbackExpected?: unknown }
  if (typeof r.authUrl !== 'string') return { kind: 'none' }
  return { kind: r.callbackExpected === true ? 'callback' : 'browser', url: r.authUrl }
}

export async function mcpAuthenticate(q: Query, name: string): Promise<McpAuthStart> {
  const p = q as unknown as PrivateMcpAuth
  if (typeof p.mcpAuthenticate !== 'function') return { kind: 'unavailable' }
  return toAuthStart(await p.mcpAuthenticate(name))
}

export async function mcpClearAuth(q: Query, name: string): Promise<McpAuthCleared> {
  const p = q as unknown as PrivateMcpAuth
  if (typeof p.mcpClearAuth !== 'function') return 'unavailable'
  await p.mcpClearAuth(name)
  return 'cleared'
}
