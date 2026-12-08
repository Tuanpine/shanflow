// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AsideQuestion,
  AutoDenialApproval,
  CodexPairingResult,
  CodexSignInOutcome,
  CodexSignInStart,
  CodexSignInStep,
  EngineAuth,
  PlanUsageSample,
  RemoteSyncStatus
} from '@shared/protocol'
import type { AsideAnswer } from './agent-run'
import type { AsideStream } from './aside-fork'
import type { EngineLimitFeed } from './engine-limit-feed'
import type { CrossAgentRunner } from './cross-agent'
import type { EngineAsideSource, ExternalEnginePort } from './external-engine'

export interface CodexEnginePort extends ExternalEnginePort, EngineLimitFeed, CrossAgentRunner {
  readonly engine: 'codex'
  binaryChanged(): Promise<EngineAuth>
  limitHistory(): PlanUsageSample[]
  approveDeniedAction(reviewId: string, rootThreadId: string): Promise<AutoDenialApproval>
  askAside(sessionId: string, source: CodexAsideSource, ask: AsideQuestion, stream: AsideStream): Promise<AsideAnswer | null>
  readonly signIn: CodexSignInPort
  readonly remote: CodexRemotePort
  onForeignTurn(listener: (turn: ForeignTurn) => boolean): () => void
}

export interface ForeignTurn {
  threadId: string
  turnId: string
}

export interface CodexRemotePort {
  status(): RemoteSyncStatus
  setWanted(on: boolean): Promise<RemoteSyncStatus>
  pairing(): Promise<CodexPairingResult>
  endPairing(): void
  revoke(deviceId: string): Promise<RemoteSyncStatus>
  watch(threadId: string): void
  onStatus(listener: (status: RemoteSyncStatus) => void): () => void
}

export type CodexAsideSource = EngineAsideSource

export interface CodexSignInPort {
  start(start: CodexSignInStart): Promise<CodexSignInStep>
  ended(): Promise<CodexSignInOutcome>
  cancel(): Promise<void>
  signOut(): Promise<boolean>
}
