// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AsideQuestion,
  AutoDenialApproval,
  CodexSignInOutcome,
  CodexSignInStart,
  CodexSignInStep,
  EngineAuth,
  EngineRecheck,
  PlanUsageSample,
  SupportedModel
} from '@shared/protocol'
import type { AsideAnswer } from './agent-run'
import type { AsideStream } from './aside-fork'
import type { EngineLimitFeed } from './engine-limit-feed'
import type { CrossAgentRunner } from './cross-agent'

export interface CodexEnginePort extends EngineLimitFeed, CrossAgentRunner {
  modelEntries(): Promise<SupportedModel[]>
  dispose(): Promise<void> | undefined
  auth(recheck?: EngineRecheck): Promise<EngineAuth>
  onAuthChanged(listener: (auth: EngineAuth) => void): () => void
  binaryChanged(): Promise<EngineAuth>
  downloadCodex(): Promise<EngineAuth>
  cancelDownload(): void
  limitHistory(): PlanUsageSample[]
  approveDeniedAction(reviewId: string, rootThreadId: string): Promise<AutoDenialApproval>
  askAside(sessionId: string, source: CodexAsideSource, ask: AsideQuestion, stream: AsideStream): Promise<AsideAnswer | null>
  readonly signIn: CodexSignInPort
  dropSession(sessionId: string): void
}

export type CodexAsideSource = ({ thread: string } | { cwd: string }) & { nextStepsOff?: boolean | undefined }

export interface CodexSignInPort {
  start(start: CodexSignInStart): Promise<CodexSignInStep>
  ended(): Promise<CodexSignInOutcome>
  cancel(): Promise<void>
}
