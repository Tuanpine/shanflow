// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { relative, resolve } from 'path'
import type { RewindFileEntry, RewindFileRestore, RewindFilesPreview, Session } from '@shared/protocol'
import { ownRoot, sessionRoot } from '@shared/protocol'
import type { AgentRun } from '../ports'
import type { Ports } from '../ports'
import { logger } from '../platform/logger'

const rlog = logger('rewind-files')

function normalizeRewindPath(cwd: string, p: string): string {
  return relative(cwd, resolve(cwd, p))
}

type RewindFilesCoordinatorPorts = Pick<Ports, 'timeline' | 'transcripts'>
type PromptFrame = { uuid?: unknown; timestamp?: unknown }

export class RewindFilesCoordinator {
  public constructor(
    private readonly ports: RewindFilesCoordinatorPorts,
    private readonly warmHandle: (sessionId: string) => Promise<AgentRun | undefined>
  ) {}

  public async preview(session: Session, promptCheckpointUuid: string): Promise<RewindFilesPreview> {
    const unavailable = (reason: NonNullable<RewindFilesPreview['unavailableReason']>): RewindFilesPreview => ({
      files: [],
      insertions: 0,
      deletions: 0,
      unavailableReason: reason
    })
    const warm = await this.warmHandle(session.id)
    if (!warm?.rewindFiles) return unavailable('session-not-live')
    const probe = await warm.rewindFiles(promptCheckpointUuid, { dryRun: true }).catch(() => null)
    if (!probe) return unavailable('session-not-live')
    if (!probe.canRewind || probe.files.length === 0) return unavailable('nothing-to-restore')
    const cwd = ownRoot(session)
    const fates = this.fates(session, promptCheckpointUuid, cwd)
    const files: RewindFileEntry[] = []
    let unclassified = 0
    for (const p of probe.files) {
      const key = normalizeRewindPath(cwd, p)
      const status = fates.get(key)
      if (status) files.push({ path: key, status })
      else unclassified++
    }
    if (unclassified > 0) {
      rlog.error(
        `[${session.id.slice(0, 8)}] FR-34 preview: ${unclassified}/${probe.files.length} restored path(s) have ` +
          `no change-point provenance — join-key/normalization bug or invariant violation; gating restore`
      )
      return unavailable('unclassified')
    }
    return { files, insertions: probe.insertions, deletions: probe.deletions }
  }

  public async restore(session: Session, promptCheckpointUuid: string): Promise<RewindFileRestore> {
    const warm = await this.warmHandle(session.id)
    if (!warm?.rewindFiles) return 'skipped'
    try {
      const probe = await warm.rewindFiles(promptCheckpointUuid, { dryRun: true })
      if (!probe.canRewind) return 'skipped'
      await warm.rewindFiles(promptCheckpointUuid)
      rlog.info(
        `[${session.id.slice(0, 8)}] rewindFiles restored ${probe.files.length} file(s) (+${probe.insertions}/-${probe.deletions})`
      )
      return 'restored'
    } catch (err) {
      rlog.warn(`[${session.id.slice(0, 8)}] rewindFiles failed — files not restored: ${err}`)
      return 'failed'
    }
  }

  private fates(
    session: Session,
    promptCheckpointUuid: string,
    cwd: string
  ): Map<string, RewindFileEntry['status']> {
    const fates = new Map<string, RewindFileEntry['status']>()
    const records = this.ports.timeline.list(session.projectId).filter((r) => r.sessionId === session.id)
    let from = records.findIndex((r) => r.checkpointUuid === promptCheckpointUuid)
    if (from < 0) {
      const sent = this.promptSentAt(session, promptCheckpointUuid)
      from = sent === undefined ? -1 : records.findIndex((r) => r.at > sent)
    }
    if (from < 0) return fates
    for (const rec of records.slice(from)) {
      for (const f of rec.files) {
        const key = normalizeRewindPath(cwd, f.path)
        if (fates.has(key)) continue
        fates.set(key, f.changeType === 'A' ? 'removed' : 'reverted')
      }
    }
    return fates
  }

  private promptSentAt(session: Session, promptCheckpointUuid: string): number | undefined {
    if (!session.agentSessionId) return undefined
    const frames = this.ports.transcripts.replayPromptFrames(sessionRoot(session), session.agentSessionId) as PromptFrame[]
    const timestamp = frames.find((f) => f.uuid === promptCheckpointUuid)?.timestamp
    const at = typeof timestamp === 'string' ? Date.parse(timestamp) : NaN
    return Number.isNaN(at) ? undefined : at
  }
}
