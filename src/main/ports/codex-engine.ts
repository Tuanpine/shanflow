// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AsideQuestion,
  AutoDenialApproval,
  CodexSignInOutcome,
  CodexSignInStart,
  CodexSignInStep,
  EngineAuth,
  PlanUsageSample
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
}

export type CodexAsideSource = EngineAsideSource

export interface CodexSignInPort {
  start(start: CodexSignInStart): Promise<CodexSignInStep>
  ended(): Promise<CodexSignInOutcome>
  cancel(): Promise<void>
  signOut(): Promise<boolean>
}
