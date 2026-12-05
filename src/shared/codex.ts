// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  asAgentSessionId,
  type AgentEngine,
  type AgentSessionId,
  type EngineAuth,
  type ExternalEngine,
  type ModelId,
  type Session,
  type ThinkingMode
} from './protocol'

export const CODEX_PREFIX = 'codex:'
export const CODEX_DEFAULT_MODEL: ModelId = 'codex:default'
export const CODEX_DEFAULT_THINKING: ThinkingMode = 'high'

type EngineFacts = Pick<Session, 'engine' | 'agentSessionId'>

export function isCodexModel(model: ModelId | undefined): boolean {
  return model?.startsWith(CODEX_PREFIX) ?? false
}

export function modelEngine(model: ModelId): AgentEngine {
  return isCodexModel(model) ? 'codex' : 'claude'
}

export function codexModelId(wireModel: string): ModelId {
  return `${CODEX_PREFIX}${wireModel}`
}

export function codexWireModel(model: ModelId): string | undefined {
  if (!isCodexModel(model) || model === CODEX_DEFAULT_MODEL) return undefined
  return model.slice(CODEX_PREFIX.length) || undefined
}

export function isCodexAgentSessionId(id: string | undefined): boolean {
  return id?.startsWith(CODEX_PREFIX) ?? false
}

export function codexAgentSessionId(threadId: string): AgentSessionId {
  return asAgentSessionId(`${CODEX_PREFIX}${threadId}`)
}

export function codexThreadId(agentSessionId: string): string {
  const threadId = agentSessionId.slice(CODEX_PREFIX.length)
  if (!isCodexAgentSessionId(agentSessionId) || !threadId) {
    throw new Error(`Not a Codex agent session id: ${agentSessionId}`)
  }
  return threadId
}

export function sessionEngine(s: EngineFacts): AgentEngine {
  return s.engine ?? (isCodexAgentSessionId(s.agentSessionId) ? 'codex' : 'claude')
}

export function isCodexSession(s: EngineFacts): boolean {
  return sessionEngine(s) === 'codex'
}

export const ENGINE_NAME: Record<AgentEngine, string> = { claude: 'Claude', codex: 'Codex' }

export const otherEngine = (engine: AgentEngine): AgentEngine => (engine === 'claude' ? 'codex' : 'claude')

export function newerThanTestedNote(version: string, testedMax: string): string {
  return `Codex ${version} is newer than the version ShanFlow was tested with (${testedMax}).`
}

export function enginesMixed(auth: Partial<Record<ExternalEngine, Pick<EngineAuth, 'state'>>>): boolean {
  return Object.values(auth).some((a) => a?.state === 'ready')
}

export const CODEX_SIGNED_OUT_MESSAGE = 'Codex isn’t signed in. Run `codex login` (or `codex login --with-api-key`) in a terminal, then retry.'
export const CODEX_LOGIN_EXPIRED_MESSAGE = 'Codex’s ChatGPT sign-in expired. Run `codex login` in a terminal, then retry.'
export const CODEX_CREDENTIALS_REJECTED_MESSAGE =
  'Codex’s credentials were turned down (401). Run `codex login` in a terminal, or fix the model provider’s credentials in your Codex config, then retry.'
