// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import {
  attachBridgeSession,
  createCodeSession,
  fetchRemoteCredentials,
  isCredentialsFailure,
  isCredentialsRejection,
  type BridgeSessionHandle,
  type CredentialsFailure,
  type RemoteCredentials
} from '@anthropic-ai/claude-agent-sdk/bridge'
import { DEFAULT_MODEL } from '@shared/protocol'
import type { BridgeAttachParams, BridgeCloseReason, BridgeInboundSink } from '../../ports'
import { logger } from '../../platform/logger'
import { isSupportedModel } from '../models'
import { bridgeCallbacks, scrubTokens } from './bridge-controls'
import { readOauthToken, type OauthToken } from './oauth-reader'

const blog = logger('agent/remote-bridge')

const API_BASE_URL = 'https://api.anthropic.com'
const CREATE_TIMEOUT_MS = 30_000
const MINT_TIMEOUT_MS = 15_000
const SESSION_TAGS = ['shanflow']

const ENTITLEMENT_MARKERS = ['not_in_rollout', 'feature_disabled', 'public_grouping_hosted_only']

export interface AttachedSession {
  readonly handle: BridgeSessionHandle
  readonly cseId: string
  readonly epoch: number
  readonly expiresInSec: number
}

export type AttachOutcome =
  | { readonly ok: true; readonly session: AttachedSession }
  | { readonly ok: false; readonly reason: BridgeCloseReason }

export type MintOutcome =
  | { readonly ok: true; readonly creds: RemoteCredentials }
  | { readonly ok: false; readonly reason: BridgeCloseReason }

export interface AttachHooks {
  readonly onTerminal: (sessionId: string) => void
  readonly isReplayedEcho?: (msg: SDKMessage) => boolean
}

export async function mintCredentials(cseId: string): Promise<MintOutcome> {
  const read = await readOauthToken()
  if (!read.ok) return { ok: false, reason: read.stale ? 'creds-stale-login' : 'no-token' }
  return mintWith(cseId, read.token)
}

async function mintWith(cseId: string, token: OauthToken): Promise<MintOutcome> {
  const { accessToken, trustedDeviceToken } = token
  const creds = await fetchRemoteCredentials(
    cseId,
    API_BASE_URL,
    accessToken,
    MINT_TIMEOUT_MS,
    trustedDeviceToken
  )
  if (creds === null) return { ok: false, reason: 'network' }
  if (isCredentialsRejection(creds)) return { ok: false, reason: 'creds-stale-login' }
  if (isCredentialsFailure(creds)) return { ok: false, reason: credsReason(creds) }
  return { ok: true, creds }
}

function credsReason(failure: CredentialsFailure): BridgeCloseReason {
  if (failure.reason === 'untrusted_device') return 'creds-untrusted'
  if (failure.reason === 'session_stale_relogin') return 'creds-stale-login'
  if (failure.reason === 'invalid_session_id') return 'creds-invalid'
  return 'network'
}

export async function createAndAttach(
  params: BridgeAttachParams,
  sink: BridgeInboundSink,
  hooks: AttachHooks
): Promise<AttachOutcome> {
  const read = await readOauthToken()
  if (!read.ok) return { ok: false, reason: read.stale ? 'creds-stale-login' : 'no-token' }
  const created = params.resume?.cseId ?? (await createSession(params, read.token))
  if (typeof created !== 'string') return created
  const minted = await mintWith(created, read.token)
  if (!minted.ok) return minted
  return openTransport({ params, sink, hooks, cseId: created, creds: minted.creds })
}

async function createSession(
  params: BridgeAttachParams,
  token: OauthToken
): Promise<string | { readonly ok: false; readonly reason: BridgeCloseReason }> {
  const model = params.model === DEFAULT_MODEL ? undefined : params.model
  const cseId = await createCodeSession(
    API_BASE_URL,
    token.accessToken,
    params.title,
    CREATE_TIMEOUT_MS,
    SESSION_TAGS,
    params.gitContext,
    params.cwd,
    model
  )
  if (typeof cseId === 'string') return cseId
  if (cseId === null) return { ok: false, reason: 'network' }
  if (isCredentialsRejection(cseId)) return { ok: false, reason: 'creds-stale-login' }
  return { ok: false, reason: createReason(cseId.status, cseId.detail) }
}

function createReason(status: number, detail: string | undefined): BridgeCloseReason {
  const entitled = status !== 403 && !ENTITLEMENT_MARKERS.some((m) => detail?.includes(m))
  return entitled ? 'network' : 'not-entitled'
}

interface OpenTransportParams {
  readonly params: BridgeAttachParams
  readonly sink: BridgeInboundSink
  readonly hooks: AttachHooks
  readonly cseId: string
  readonly creds: RemoteCredentials
}

async function openTransport(p: OpenTransportParams): Promise<AttachOutcome> {
  const resumeSeq = p.params.resume?.sequenceNum
  try {
    const handle = await attachBridgeSession({
      sessionId: p.cseId,
      ingressToken: p.creds.worker_jwt,
      apiBaseUrl: p.creds.api_base_url,
      epoch: p.creds.worker_epoch,
      ...(resumeSeq !== undefined ? { initialSequenceNum: resumeSeq } : {}),
      ...bridgeCallbacks({
        sessionId: p.params.sessionId,
        sink: p.sink,
        onTerminal: p.hooks.onTerminal,
        ...(p.hooks.isReplayedEcho !== undefined ? { isReplayedEcho: p.hooks.isReplayedEcho } : {}),
        isSupportedModel
      })
    })
    return {
      ok: true,
      session: {
        handle,
        cseId: p.cseId,
        epoch: p.creds.worker_epoch,
        expiresInSec: p.creds.expires_in
      }
    }
  } catch (err) {
    blog.warn(`attach failed for ${p.cseId}: ${scrubTokens(err)}`)
    return { ok: false, reason: 'network' }
  }
}
