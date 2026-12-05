// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { APP_MCP_SERVERS } from '../app-mcp-names'

export interface McpStatusLite {
  name: string
  status: string
}

export type McpReadyOutcome = 'ready' | 'aborted' | 'timeout'

export const MCP_READY_TIMEOUT_MS = 30000
export const MCP_READY_POLL_MS = 200
export const MCP_READY_MIN_MS = 600

export interface WaitForMcpReadyDeps {
  getStatus: () => Promise<McpStatusLite[] | null | undefined>
  aborted: () => boolean
  expected?: string[]
  now?: () => number
  delay?: (ms: number) => Promise<void>
  timeoutMs?: number
  pollMs?: number
  minMs?: number
  log?: (msg: string) => void
}

export async function waitForMcpReady(deps: WaitForMcpReadyDeps): Promise<McpReadyOutcome> {
  const now = deps.now ?? Date.now
  const delay = deps.delay ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const timeoutMs = deps.timeoutMs ?? MCP_READY_TIMEOUT_MS
  const pollMs = deps.pollMs ?? MCP_READY_POLL_MS
  const minMs = deps.minMs ?? MCP_READY_MIN_MS
  const start = now()
  const deadline = start + timeoutMs
  let lastKey: string | null = null
  const expected = (deps.expected ?? []).filter((n) => !APP_MCP_SERVERS.has(n))
  let lastMissing: string[] = expected

  while (now() < deadline) {
    if (deps.aborted()) return 'aborted'
    let statuses: McpStatusLite[]
    try {
      statuses = (await deps.getStatus()) ?? []
    } catch {
      await delay(pollMs)
      continue
    }
    const ext = statuses.filter((s) => !APP_MCP_SERVERS.has(s.name))
    const settledNames = new Set(ext.filter((s) => s.status !== 'pending').map((s) => s.name))
    const missingExpected = expected.filter((n) => !settledNames.has(n))
    if (ext.length === 0 && missingExpected.length === 0) {
      if (now() - start >= minMs) return 'ready'
      await delay(pollMs)
      continue
    }
    const pending = ext.some((s) => s.status === 'pending')
    const key = ext
      .map((s) => `${s.name}:${s.status}`)
      .sort()
      .join('|')
    if (!pending && missingExpected.length === 0 && key === lastKey && now() - start >= minMs) {
      deps.log?.(`MCP settled before first prompt: [${key}]`)
      return 'ready'
    }
    lastKey = key
    lastMissing = missingExpected
    await delay(pollMs)
  }
  deps.log?.(`MCP gate timed out — last=[${lastKey ?? ''}] missing=[${lastMissing.join('|')}]`)
  return 'timeout'
}
