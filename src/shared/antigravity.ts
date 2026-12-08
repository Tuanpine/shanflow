// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { asAgentSessionId, type AgentSessionId, type AppSettings, type ModelId, type ThinkingMode } from './protocol'
import { AGY_DEFAULT_MODEL, AGY_PREFIX } from './engines'

export { AGY_PREFIX, AGY_DEFAULT_MODEL, AGY_DEFAULT_THINKING } from './engines'

export function isAgyModel(model: ModelId | undefined): boolean {
  return model?.startsWith(AGY_PREFIX) ?? false
}

export function agyModelId(wireModel: string): ModelId {
  return `${AGY_PREFIX}${wireModel}`
}

export function agyThoughtLevel(thinking: ThinkingMode | undefined): string | undefined {
  return thinking === 'extra' ? 'xhigh' : thinking === 'low' || thinking === 'medium' || thinking === 'high' ? thinking : undefined
}

export function agyWireModel(model: ModelId): string | undefined {
  if (!isAgyModel(model) || model === AGY_DEFAULT_MODEL) return undefined
  return model.slice(AGY_PREFIX.length) || undefined
}

export function agyAgentSessionId(conversationId: string): AgentSessionId {
  return asAgentSessionId(`${AGY_PREFIX}${conversationId}`)
}

export const AGY_ACP_ID_PREFIX = 'acp_'

export function agyConversationId(agentSessionId: string): string {
  const conversationId = agentSessionId.slice(AGY_PREFIX.length)
  if (!agentSessionId.startsWith(AGY_PREFIX) || !conversationId) {
    throw new Error(`Not an Antigravity agent session id: ${agentSessionId}`)
  }
  return conversationId
}

export const AGY_INSTALL_CMD = {
  posix: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
  windows: 'irm https://antigravity.google/cli/install.ps1 | iex'
} as const

export const AGY_LOGOUT_CMD = '/logout'

export const AGY_SIGNED_OUT_MESSAGE = 'Antigravity is signed out. Sign in with Google in Settings → Antigravity.'

export const isAgyVerifyReply = (text: string): boolean => /^\W*verification required\W*$/i.test(text.trim())

export function agyCrossEngineOn(settings: Pick<AppSettings, 'agyCrossEngine'>): boolean {
  return settings.agyCrossEngine !== false
}
