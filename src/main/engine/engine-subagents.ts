// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem, SubAgentMeta } from '@shared/protocol'
import { isCodexAgentSessionId } from '@shared/codex'
import type { Awaitable, SubAgentStore } from '../ports'
import { logger } from '../platform/logger'

const log = logger('engine')

export interface CodexSubAgentReads {
  getSubAgentRuns(agentSessionId: string): Promise<Record<string, HistoryItem[]>>
  getSubAgentMeta(agentSessionId: string): Promise<Record<string, SubAgentMeta>>
}

export class EngineSubAgents implements SubAgentStore {
  public constructor(
    private readonly claude: SubAgentStore,
    private readonly codex: CodexSubAgentReads
  ) {}

  public record(agentSessionId: string, raw: unknown): void {
    if (!isCodexAgentSessionId(agentSessionId)) this.claude.record(agentSessionId, raw)
  }

  public getRuns(agentSessionId: string): Awaitable<Record<string, HistoryItem[]>> {
    if (!isCodexAgentSessionId(agentSessionId)) return this.claude.getRuns(agentSessionId)
    return orEmpty(`sub-agent runs of ${agentSessionId}`, this.codex.getSubAgentRuns(agentSessionId))
  }

  public getMeta(agentSessionId: string): Awaitable<Record<string, SubAgentMeta>> {
    if (!isCodexAgentSessionId(agentSessionId)) return this.claude.getMeta(agentSessionId)
    return orEmpty(`sub-agent meta of ${agentSessionId}`, this.codex.getSubAgentMeta(agentSessionId))
  }

  public delete(agentSessionId: string): void {
    if (!isCodexAgentSessionId(agentSessionId)) this.claude.delete(agentSessionId)
  }
}

function orEmpty<T>(label: string, op: Promise<Record<string, T>>): Promise<Record<string, T>> {
  return op.catch((e: unknown) => {
    log.warn(`codex ${label} failed: ${e instanceof Error ? e.message : String(e)}`)
    return {}
  })
}
