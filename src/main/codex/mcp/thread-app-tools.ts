// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AppToolHost, AppToolLease } from '../../ports'
import type { JsonValue } from '../server/protocol/serde_json/JsonValue'
import { appToolsConfig } from './thread-mcp-config'

export interface AppToolsOpen {
  readonly config: Record<string, JsonValue>
  bound(threadId: string): void
  discard(): void
}

interface ThreadLeases {
  sessionId: string
  leases: AppToolLease[]
}

const NO_APP_TOOLS: AppToolsOpen = { config: {}, bound: () => undefined, discard: () => undefined }

export class ThreadAppTools {
  private readonly threads = new Map<string, ThreadLeases>()

  public constructor(private readonly host: AppToolHost | undefined) {}

  public async open(sessionId: string, nextStepsOff = false): Promise<AppToolsOpen> {
    const lease = await this.host?.lease(sessionId).catch(() => undefined)
    if (lease === undefined) return NO_APP_TOOLS
    return { config: appToolsConfig(lease, nextStepsOff), bound: (threadId) => this.bind(threadId, sessionId, lease), discard: () => lease.revoke() }
  }

  public attach(threadId: string, runId: string): () => void {
    const leases = this.threads.get(threadId)?.leases ?? []
    for (const lease of leases) lease.attach(runId)
    return () => {
      for (const lease of leases) lease.detach(runId)
    }
  }

  public unloaded(threadId: string): void {
    for (const lease of this.threads.get(threadId)?.leases ?? []) lease.revoke()
    this.threads.delete(threadId)
  }

  public serverExited(): void {
    for (const threadId of [...this.threads.keys()]) this.unloaded(threadId)
  }

  public dropSession(sessionId: string): void {
    this.host?.revokeSession(sessionId)
    for (const [threadId, bound] of [...this.threads]) if (bound.sessionId === sessionId) this.threads.delete(threadId)
  }

  private bind(threadId: string, sessionId: string, lease: AppToolLease): void {
    lease.admit((meta) => meta?.threadId === threadId)
    const bound = this.threads.get(threadId)
    if (bound) bound.leases.push(lease)
    else this.threads.set(threadId, { sessionId, leases: [lease] })
  }
}
