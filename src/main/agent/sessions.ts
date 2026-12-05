// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { forkSession, renameSession } from '@anthropic-ai/claude-agent-sdk'
import { logger } from '../platform/logger'

const log = logger('agent/sessions')

export async function forkAgentSession(
  agentSessionId: string,
  upToMessageId: string | undefined,
  dir: string
): Promise<string> {
  const { sessionId } = await forkSession(agentSessionId, { dir, ...(upToMessageId ? { upToMessageId } : {}) })
  return sessionId
}

export async function renameAgentSession(
  agentSessionId: string,
  title: string,
  dir: string
): Promise<void> {
  const name = title.trim()
  if (!agentSessionId || !name) return
  try {
    await renameSession(agentSessionId, name, { dir })
  } catch (e) {
    log.warn(`renameSession failed (non-critical): ${e instanceof Error ? e.message : e}`)
  }
}
