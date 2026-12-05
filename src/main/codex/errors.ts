// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { CODEX_CREDENTIALS_REJECTED_MESSAGE, CODEX_LOGIN_EXPIRED_MESSAGE, CODEX_SIGNED_OUT_MESSAGE, newerThanTestedNote } from '@shared/codex'
import type { FailureKind, TurnFailure } from '@shared/protocol'
import { isContextError } from '../transcript'
import { authRejected } from './auth-facts'
import type { BinarySource } from './env'
import { RpcError } from './server/rpc'
import type { TurnError } from './server/protocol/v2/TurnError'
import { CODEX_DOWNLOAD_VERSION, codexPackageFor } from './download/pin'
import { CODEX_TESTED_MAX, supportedVersionsLabel, versionSkew, versionStanding } from './version'

export type CodexUnavailableReason = 'not-found' | 'version' | 'spawn-failed' | 'crash-loop' | 'signed-out'

export interface FoundBinary {
  path: string
  source?: BinarySource | undefined
}

export class CodexUnavailableError extends Error {
  public constructor(
    public readonly reason: CodexUnavailableReason,
    public readonly detail: string,
    public readonly found?: FoundBinary
  ) {
    super(`Codex unavailable (${reason}): ${detail}`)
    this.name = 'CodexUnavailableError'
  }
}

export const codexNotInstalled = (err: unknown): boolean =>
  err instanceof CodexUnavailableError && err.reason === 'not-found' && !err.found

const BUSY_ELSEWHERE_MESSAGE = 'This Codex thread is open in another Codex app. Close it there, then retry.'

export class ThreadBusyElsewhereError extends Error {
  public constructor(message: string = BUSY_ELSEWHERE_MESSAGE) {
    super(message)
    this.name = 'ThreadBusyElsewhereError'
  }
}

export class ImplicitSteerError extends Error {
  public constructor(public readonly turnId: string) {
    super(`turn/start folded into the live turn ${turnId}`)
    this.name = 'ImplicitSteerError'
  }
}

export type RpcErrorKind =
  | 'busy-elsewhere'
  | 'closing'
  | 'compacting'
  | 'not-loaded'
  | 'no-rollout'
  | 'not-found'
  | 'not-paginated'
  | 'not-materialized'
  | 'other'

const RPC_ERROR_KINDS: ReadonlyArray<[string, RpcErrorKind]> = [
  ['is not materialized yet', 'not-materialized'],
  ['thread/revert only supports paginated threads', 'not-paginated'],
  ['already has an active writer', 'busy-elsewhere'],
  ['activeturnnotsteerable { turn_kind: compact }', 'compacting'],
  ['is closing; retry', 'closing'],
  ['thread not loaded', 'not-loaded'],
  ['no rollout found', 'no-rollout'],
  ['thread not found', 'not-found']
]

export function classifyRpcError(err: unknown): RpcErrorKind {
  if (!(err instanceof RpcError)) return 'other'
  const message = err.message.toLowerCase()
  return RPC_ERROR_KINDS.find(([needle]) => message.includes(needle))?.[1] ?? 'other'
}

const NOT_INSTALLED_MESSAGE = 'Codex isn’t installed. Install it, or choose it in Settings → Engines.'
const SIGNED_OUT_MESSAGE = CODEX_SIGNED_OUT_MESSAGE
const CANT_START_MESSAGE = 'Codex couldn’t start. Retry in a minute.'
const LOGIN_EXPIRED_MESSAGE = CODEX_LOGIN_EXPIRED_MESSAGE
const CREDENTIALS_REJECTED_MESSAGE = CODEX_CREDENTIALS_REJECTED_MESSAGE
const USAGE_LIMIT_MESSAGE = 'You’ve reached your Codex usage limit.'

export function downloadUsable(err: CodexUnavailableError): true | undefined {
  const named = err.found?.source === 'env' || err.found?.source === 'setting' || err.found?.source === 'override'
  const older = err.reason === 'version' && versionStanding(err.detail) === 'older'
  return !named && (older || err.reason === 'not-found') ? true : undefined
}

const HERE_TO_DOWNLOAD = codexPackageFor(process.platform, process.arch) !== undefined

export function unavailableMessage(err: CodexUnavailableError, downloadable = HERE_TO_DOWNLOAD): string {
  switch (err.reason) {
    case 'not-found':
      return NOT_INSTALLED_MESSAGE
    case 'version':
      return downloadable && downloadUsable(err)
        ? `Codex ${err.detail} isn’t supported. This build needs ${supportedVersionsLabel()}. Download ${CODEX_DOWNLOAD_VERSION} in Settings → Engines.`
        : `Codex ${err.detail} isn’t supported. This build needs ${supportedVersionsLabel()} (Settings → Engines).`
    case 'signed-out':
      return SIGNED_OUT_MESSAGE
    case 'crash-loop':
    case 'spawn-failed':
      return CANT_START_MESSAGE
  }
}

const TURN_ERRORS: Partial<Record<string, FailureCopy>> = {
  contextWindowExceeded: { text: 'This Codex thread is out of context window.', mapped: true, failure: 'context' },
  serverOverloaded: { text: 'Codex is overloaded. Try again shortly.', mapped: true, failure: 'overload' }
}

export interface FailureCopy {
  readonly text: string
  readonly mapped: boolean
  readonly failure: FailureKind
}

const CHATGPT_MODEL_REFUSED = /model is not supported when using Codex with a ChatGPT account/i

const FAILED_WITHOUT_ERROR: FailureCopy = { text: 'The Codex turn failed.', mapped: false, failure: 'other' }

export function turnErrorCopy(err: TurnError | null): FailureCopy {
  if (!err) return FAILED_WITHOUT_ERROR
  const info = err.codexErrorInfo
  if (info === 'usageLimitExceeded')
    return { text: err.message.trim() || USAGE_LIMIT_MESSAGE, mapped: true, failure: 'other' }
  if (authRejected(info)) {
    const text = info === 'unauthorized' ? LOGIN_EXPIRED_MESSAGE : CREDENTIALS_REJECTED_MESSAGE
    return { text, mapped: true, failure: 'auth' }
  }
  if (CHATGPT_MODEL_REFUSED.test(err.message)) return { text: err.message, mapped: false, failure: 'model' }
  const known = typeof info === 'string' ? TURN_ERRORS[info] : undefined
  return known ?? { text: err.message, mapped: false, failure: isContextError(err.message) ? 'context' : 'other' }
}

export function turnErrorMessage(err: TurnError): string {
  return turnErrorCopy(err).text
}

export function startErrorCopy(err: unknown): FailureCopy {
  if (err instanceof CodexUnavailableError)
    return { text: unavailableMessage(err), mapped: true, failure: err.reason === 'signed-out' ? 'auth' : 'other' }
  if (err instanceof ThreadBusyElsewhereError) return { text: err.message, mapped: true, failure: 'other' }
  const text = `Codex couldn’t start this turn: ${err instanceof Error ? err.message : String(err)}`
  return { text, mapped: false, failure: 'other' }
}

export function startErrorMessage(err: unknown): string {
  return startErrorCopy(err).text
}

export function failureNotice(copy: FailureCopy, runningVersion: string | undefined): TurnFailure {
  return { kind: 'failed', failure: copy.failure, message: failureLine(copy, runningVersion) }
}

export function failureLine(copy: FailureCopy, runningVersion: string | undefined): string {
  if (copy.mapped || runningVersion === undefined || versionSkew(runningVersion) === 0) return copy.text
  const text = copy.text.trimEnd()
  const sentence = /[.!?]$/.test(text) ? text : `${text}.`
  return `${sentence} ${newerThanTestedNote(runningVersion, CODEX_TESTED_MAX)}`
}
