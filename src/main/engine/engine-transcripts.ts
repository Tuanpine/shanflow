// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem, HistoryPage, UsageSnapshot } from '@shared/protocol'
import { isCodexAgentSessionId } from '@shared/codex'
import type { Awaitable, DiscoveredSession, ExternalSession, ForkFate, HistoryReadOpts, RewindFate, TranscriptStore } from '../ports'
import type { RewindPlan } from '../history/history'
import { logger } from '../platform/logger'

const log = logger('engine')

export interface CodexTranscriptsLike {
  getHistory(agentSessionId: string, opts?: HistoryReadOpts): Promise<HistoryPage>
  rename(agentSessionId: string, title: string): Promise<void>
  archive(agentSessionId: string): Promise<void>
  unarchive(agentSessionId: string): Promise<void>
  delete(agentSessionId: string): Promise<boolean>
  latestUsage(agentSessionId: string): Promise<UsageSnapshot | null>
  forkBefore?(agentSessionId: string, anchor: string | undefined): Promise<ForkFate>
  rewindBefore?(agentSessionId: string, anchor: string): Promise<RewindFate>
  discoverExternal?(projectPath: string, opts: { mayStart: boolean }): Promise<ExternalSession[] | null>
  watchExternal?(onSession: (agentSessionId: string, cwd: string) => void): () => void
}

const FORK_REFUSED = 'Fork isn’t available for Codex sessions yet.'
const REWIND_REFUSED = 'Rewind isn’t available for Codex sessions yet.'

export class EngineTranscripts implements TranscriptStore {
  public constructor(
    private readonly claude: TranscriptStore,
    private readonly codex: CodexTranscriptsLike
  ) {}

  public discoverSessions(projectPath: string): DiscoveredSession[] {
    return this.claude.discoverSessions(projectPath)
  }

  public discoverExternal(projectPath: string, opts: { mayStart: boolean }): Promise<ExternalSession[] | null> {
    const listing = this.codex.discoverExternal?.(projectPath, opts) ?? Promise.resolve(null)
    return orFallback(`thread list of ${projectPath}`, listing, null)
  }

  public watchExternal(onSession: (agentSessionId: string, cwd: string) => void): () => void {
    return this.codex.watchExternal?.(onSession) ?? (() => {})
  }

  public getHistory(projectPath: string, agentSessionId: string, opts?: HistoryReadOpts): Awaitable<HistoryPage> {
    if (isCodexAgentSessionId(agentSessionId)) return this.codex.getHistory(agentSessionId, opts)
    return this.claude.getHistory(projectPath, agentSessionId, opts)
  }

  public getWorkflowAgentHistory(projectPath: string, ownerAgentSessionId: string, agentId: string): HistoryItem[] {
    if (isCodexAgentSessionId(ownerAgentSessionId)) return []
    return this.claude.getWorkflowAgentHistory(projectPath, ownerAgentSessionId, agentId)
  }

  public subAgentEffort(projectPath: string, ownerAgentSessionId: string, agentId: string): string | undefined {
    if (isCodexAgentSessionId(ownerAgentSessionId)) return undefined
    return this.claude.subAgentEffort(projectPath, ownerAgentSessionId, agentId)
  }

  public subAgentDroppedTokens(projectPath: string, ownerAgentSessionId: string, agentId: string): number {
    if (isCodexAgentSessionId(ownerAgentSessionId)) return 0
    return this.claude.subAgentDroppedTokens(projectPath, ownerAgentSessionId, agentId)
  }

  public deleteTranscript(projectPath: string, agentSessionId: string): Awaitable<boolean> {
    if (!isCodexAgentSessionId(agentSessionId)) return this.claude.deleteTranscript(projectPath, agentSessionId)
    return orFallback(`delete ${agentSessionId}`, this.codex.delete(agentSessionId), false)
  }

  public renameAgentSession(agentSessionId: string, title: string, projectPath: string): Promise<void> {
    if (!isCodexAgentSessionId(agentSessionId)) return this.claude.renameAgentSession(agentSessionId, title, projectPath)
    return orFallback(`rename ${agentSessionId}`, this.codex.rename(agentSessionId, title), undefined)
  }

  public archiveAgentSession(_projectPath: string, agentSessionId: string): Promise<void> {
    if (!isCodexAgentSessionId(agentSessionId)) return Promise.resolve()
    return orFallback(`archive ${agentSessionId}`, this.codex.archive(agentSessionId), undefined)
  }

  public unarchiveAgentSession(_projectPath: string, agentSessionId: string): Promise<void> {
    if (!isCodexAgentSessionId(agentSessionId)) return Promise.resolve()
    return orFallback(`unarchive ${agentSessionId}`, this.codex.unarchive(agentSessionId), undefined)
  }

  public transcriptExists(projectPath: string, agentSessionId: string): boolean {
    return isCodexAgentSessionId(agentSessionId) || this.claude.transcriptExists(projectPath, agentSessionId)
  }

  public moveTranscript(fromPath: string, toPath: string, agentSessionId: string): boolean {
    return isCodexAgentSessionId(agentSessionId) || this.claude.moveTranscript(fromPath, toPath, agentSessionId)
  }

  public latestUsage(projectPath: string, agentSessionId: string): Awaitable<UsageSnapshot | null> {
    if (!isCodexAgentSessionId(agentSessionId)) return this.claude.latestUsage(projectPath, agentSessionId)
    return orFallback(`reopen fill of ${agentSessionId}`, this.codex.latestUsage(agentSessionId), null)
  }

  public repairTranscript(projectPath: string, agentSessionId: string): number {
    return isCodexAgentSessionId(agentSessionId) ? 0 : this.claude.repairTranscript(projectPath, agentSessionId)
  }

  public replayFrames(projectPath: string, agentSessionId: string): ReadonlyArray<unknown> {
    return isCodexAgentSessionId(agentSessionId) ? [] : this.claude.replayFrames(projectPath, agentSessionId)
  }

  public replayPromptFrames(projectPath: string, agentSessionId: string): ReadonlyArray<unknown> {
    return isCodexAgentSessionId(agentSessionId) ? [] : this.claude.replayPromptFrames(projectPath, agentSessionId)
  }

  public forkBefore(agentSessionId: string, anchor: string | undefined, projectPath: string): Promise<ForkFate> {
    if (!isCodexAgentSessionId(agentSessionId)) return this.claude.forkBefore(agentSessionId, anchor, projectPath)
    return this.codex.forkBefore?.(agentSessionId, anchor) ?? Promise.reject(new Error(FORK_REFUSED))
  }

  public rewindBefore(agentSessionId: string, anchor: string): Promise<RewindFate> {
    if (!isCodexAgentSessionId(agentSessionId)) return Promise.reject(new Error(`rewindBefore is Codex-only: ${agentSessionId}`))
    return this.codex.rewindBefore?.(agentSessionId, anchor) ?? Promise.reject(new Error(REWIND_REFUSED))
  }

  public recordRewind(projectPath: string, agentSessionId: string, promptCheckpointUuid: string): boolean {
    if (isCodexAgentSessionId(agentSessionId)) return false
    return this.claude.recordRewind(projectPath, agentSessionId, promptCheckpointUuid)
  }

  public planRewind(projectPath: string, agentSessionId: string, promptCheckpointUuid: string): RewindPlan | undefined {
    if (isCodexAgentSessionId(agentSessionId)) return undefined
    return this.claude.planRewind(projectPath, agentSessionId, promptCheckpointUuid)
  }

  public recordRewindRoots(agentSessionId: string, roots: readonly string[]): void {
    if (!isCodexAgentSessionId(agentSessionId)) this.claude.recordRewindRoots(agentSessionId, roots)
  }

  public resumeAtForRewind(projectPath: string, agentSessionId: string): string | undefined {
    if (isCodexAgentSessionId(agentSessionId)) return undefined
    return this.claude.resumeAtForRewind(projectPath, agentSessionId)
  }

  public async warmChain(projectPath: string, agentSessionId: string): Promise<void> {
    if (!isCodexAgentSessionId(agentSessionId)) await this.claude.warmChain?.(projectPath, agentSessionId)
  }
}

function orFallback<T>(label: string, op: Promise<T>, fallback: T): Promise<T> {
  return op.catch((e: unknown) => {
    log.warn(`codex ${label} failed: ${e instanceof Error ? e.message : String(e)}`)
    return fallback
  })
}
