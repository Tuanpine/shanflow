// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_SERVER, CODEX_BUS_SERVER, COMPUTER_SERVER, DIAGRAM_APP_SERVER, OWN_BUS_SERVER, TERMINAL_SERVER } from '../app-mcp-names'
import { logger } from '../platform/logger'
import type { AppToolEndpoint, AppToolHost, AppToolLease } from '../ports'
import type { McpServerSpec } from './step-types'

const log = logger('antigravity/app-tools')

export class AgyAppTools {
  private readonly leases = new Map<string, Promise<AppToolLease | undefined>>()
  private readonly ready = new Map<string, AppToolLease>()

  public constructor(private readonly host: AppToolHost | undefined) {}

  public async servers(sessionId: string, nextStepsOff: boolean, reachesSessions: boolean): Promise<McpServerSpec[]> {
    const lease = await this.lease(sessionId)
    if (!lease) return []
    lease.hide(nextStepsOff ? ['wrap_up'] : [])
    const named = (name: string, endpoint: AppToolEndpoint | undefined): McpServerSpec[] =>
      endpoint ? [{ name, url: endpoint.url, headers: { ...endpoint.headers } }] : []
    return [
      ...(reachesSessions ? named(CODEX_BUS_SERVER, lease.endpoint) : named(OWN_BUS_SERVER, lease.endpointFor(OWN_BUS_SERVER))),
      ...named(BROWSER_SERVER, lease.endpointFor(BROWSER_SERVER)),
      ...named(TERMINAL_SERVER, lease.endpointFor(TERMINAL_SERVER)),
      ...named(DIAGRAM_APP_SERVER, lease.endpointFor(DIAGRAM_APP_SERVER)),
      ...named(COMPUTER_SERVER, lease.endpointFor(COMPUTER_SERVER))
    ]
  }

  public attach(sessionId: string, runId: string): () => void {
    const lease = this.ready.get(sessionId)
    lease?.attach(runId)
    return () => lease?.detach(runId)
  }

  public dropSession(sessionId: string): void {
    this.ready.get(sessionId)?.revoke()
    this.ready.delete(sessionId)
    this.leases.delete(sessionId)
    this.host?.revokeSession(sessionId)
  }

  private lease(sessionId: string): Promise<AppToolLease | undefined> {
    let lease = this.leases.get(sessionId)
    if (!lease) {
      lease = (this.host?.lease(sessionId) ?? Promise.resolve(undefined))
        .then((l) => {
          l?.admit(() => true)
          if (l) this.ready.set(sessionId, l)
          return l
        })
        .catch((err: unknown) => {
          log.warn(`no app tools for ${sessionId.slice(0, 8)}: ${err instanceof Error ? err.message : String(err)}`)
          this.leases.delete(sessionId)
          return undefined
        })
      this.leases.set(sessionId, lease)
    }
    return lease
  }
}
