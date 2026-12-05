// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ModelId, RemoteSyncLink, Session } from '@shared/protocol'
import { sessionRoot } from '@shared/protocol'
import type { BridgeAttachParams, BridgeGitContext, Ports } from '../../ports'

export type RemoteSyncReads = Pick<Ports, 'sessionStore' | 'projectConfig'>

export async function buildAttachParams(
  reads: RemoteSyncReads,
  session: Session,
  model: ModelId
): Promise<BridgeAttachParams> {
  const cwd = sessionRoot(session)
  const git = await gitContext(reads, cwd)
  const resume = resumable(session.remoteSync)
  return {
    sessionId: session.id,
    title: session.title,
    cwd,
    model,
    ...(git !== undefined ? { gitContext: git } : {}),
    ...(resume !== undefined ? { resume } : {})
  }
}

function resumable(link: Session['remoteSync']): RemoteSyncLink | undefined {
  return link?.cseId !== undefined ? link : undefined
}

async function gitContext(reads: RemoteSyncReads, cwd: string): Promise<BridgeGitContext | undefined> {
  const vcs = await reads.projectConfig.getProjectVcs(cwd).catch(() => undefined)
  if (!vcs?.git || !vcs.originUrl || !vcs.branch) return undefined
  return { gitRepoUrl: vcs.originUrl, branch: vcs.branch }
}

export function saveLink(store: Ports['sessionStore'], sessionId: string, link: RemoteSyncLink): void {
  const session = store.getSession(sessionId)
  if (!session) return
  session.remoteSync = link
  store.upsertSession(session)
}

export function saveConnectedLink(
  store: Ports['sessionStore'],
  sessionId: string,
  connected: { cseId: string; sequenceNum: number; epoch: number }
): void {
  const prior = store.getSession(sessionId)?.remoteSync
  const earned = prior?.cseId === connected.cseId ? (prior.sequenceNum ?? 0) : 0
  const sequenceNum = Math.max(connected.sequenceNum, earned)
  saveLink(store, sessionId, linkOf(connected.cseId, { sequenceNum, epoch: connected.epoch }))
}

export function clearLink(store: Ports['sessionStore'], sessionId: string): void {
  const session = store.getSession(sessionId)
  if (!session?.remoteSync) return
  delete session.remoteSync
  store.upsertSession(session)
}

export function linkOf(cseId: string, cursors: { sequenceNum?: number; epoch?: number }): RemoteSyncLink {
  if (!cursors.sequenceNum) return { cseId }
  return { cseId, sequenceNum: cursors.sequenceNum, ...(cursors.epoch !== undefined ? { epoch: cursors.epoch } : {}) }
}
