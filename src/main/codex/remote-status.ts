// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RemoteDevice, RemoteSyncReason, RemoteSyncState, RemoteSyncStatus } from '@shared/protocol'
import { CodexUnavailableError } from './errors'
import { METHOD_NOT_FOUND, REQUEST_TIMEOUT, RpcError, SERVER_GONE } from './server/rpc'
import type { RemoteControlClient, RemoteControlConnectionStatus } from './server/remote-wire'

const INVALID_REQUEST = -32600

export const REMOTE_OFF: RemoteSyncStatus = { state: 'off', scope: 'machine' }

export const remoteState = (state: RemoteSyncState, extra: Partial<RemoteSyncStatus> = {}): RemoteSyncStatus => ({
  state,
  scope: 'machine',
  ...extra
})

export const remoteError = (reason: RemoteSyncReason): RemoteSyncStatus => remoteState('error', { reason })

export function serverStatus(status: RemoteControlConnectionStatus, wasConnected: boolean, devices: readonly RemoteDevice[]): RemoteSyncStatus {
  switch (status) {
    case 'connected':
      return remoteState('connected', { devices })
    case 'connecting':
      return remoteState(wasConnected ? 'reconnecting' : 'connecting')
    case 'errored':
      return remoteState('reconnecting')
    case 'disabled':
      return remoteError('stopped')
  }
}

export function failureReason(err: unknown): RemoteSyncReason | undefined {
  if (err instanceof CodexUnavailableError) return 'codex-unavailable'
  if (!(err instanceof RpcError)) return 'network'
  if (err.code === SERVER_GONE || err.code === REQUEST_TIMEOUT) return undefined
  if (/requires ChatGPT authentication/i.test(err.message)) return 'chatgpt-sign-in'
  if (/disabled by/i.test(err.message)) return 'policy-disabled'
  if (err.code === INVALID_REQUEST || err.code === METHOD_NOT_FOUND) return 'codex-unavailable'
  if (/sqlite state db is unavailable|unavailable for this app-server/i.test(err.message)) return 'codex-unavailable'
  return 'network'
}

export const failureCode = (err: unknown): string => (err instanceof RpcError ? String(err.code) : 'local')

export function toDevice(client: RemoteControlClient): RemoteDevice {
  const name = client.displayName ?? client.deviceModel ?? 'Phone'
  return { id: client.clientId, name, ...(client.lastSeenAt !== null ? { lastSeenAt: client.lastSeenAt * 1000 } : {}) }
}
