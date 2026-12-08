// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type RemoteControlConnectionStatus = 'disabled' | 'connecting' | 'connected' | 'errored'

export interface RemoteControlStatusResponse {
  status: RemoteControlConnectionStatus
  serverName: string
  installationId: string
  environmentId: string | null
}

export interface RemotePairingStartResponse {
  pairingCode: string
  manualPairingCode: string | null
  environmentId: string
  expiresAt: number
}

export interface RemoteControlClient {
  clientId: string
  displayName: string | null
  deviceType: string | null
  platform: string | null
  osVersion: string | null
  deviceModel: string | null
  appVersion: string | null
  lastSeenAt: number | null
}

export interface RemoteWire {
  'remoteControl/enable': [{ ephemeral: true }, RemoteControlStatusResponse]
  'remoteControl/disable': [{ ephemeral: true }, RemoteControlStatusResponse]
  'remoteControl/status/read': [undefined, RemoteControlStatusResponse]
  'remoteControl/pairing/start': [{ manualCode: false }, RemotePairingStartResponse]
  'remoteControl/pairing/status': [{ pairingCode: string }, { claimed: boolean }]
  'remoteControl/client/list': [{ environmentId: string; limit: number }, { data: RemoteControlClient[]; nextCursor: string | null }]
  'remoteControl/client/revoke': [{ environmentId: string; clientId: string }, unknown]
}

export type RemoteMethod = keyof RemoteWire

export const REMOTE_REDACTED: ReadonlySet<RemoteMethod> = new Set<RemoteMethod>(['remoteControl/pairing/start', 'remoteControl/pairing/status'])

export const REDACTED = '[redacted]'
