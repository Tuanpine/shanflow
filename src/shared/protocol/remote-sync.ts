// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BaseEvent } from './domain'

export type RemoteSyncState = 'off' | 'connecting' | 'connected' | 'reconnecting' | 'error'

export type RemoteSyncReason =
  | 'stopped'
  | 'superseded'
  | 'jwt-expired'
  | 'creds-untrusted'
  | 'creds-stale-login'
  | 'creds-invalid'
  | 'not-entitled'
  | 'no-token'
  | 'network'
  | 'engine-unsupported'

export type RemoteSyncView = 'resumed' | 'fresh'

export interface RemoteSyncStatus {
  readonly state: RemoteSyncState
  readonly reason?: RemoteSyncReason
  readonly view?: RemoteSyncView
  readonly url?: string
}

export function remoteSessionUrl(cseId: string): string {
  return `https://claude.ai/code/${cseId}`
}

export interface RemoteSyncLink {
  readonly cseId: string
  readonly sequenceNum?: number
  readonly epoch?: number
}

export interface RemoteSyncApi {
  startRemoteSync(sessionId: string): Promise<RemoteSyncStatus>
  stopRemoteSync(sessionId: string): Promise<RemoteSyncStatus>
  getRemoteSyncStatus(sessionId: string): Promise<RemoteSyncStatus>
}

export type RemoteSyncEvent =
  | (BaseEvent & { type: 'sync.status'; status: RemoteSyncStatus })
  | (BaseEvent & { type: 'sync.inbound'; text: string; clientMsgId: string })
