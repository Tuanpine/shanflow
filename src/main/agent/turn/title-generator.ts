// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Query } from '@anthropic-ai/claude-agent-sdk'
import { logger } from '../../platform/logger'

const tlog = logger('agent/turn')

interface TitleHandle {
  generateSessionTitle?(description: string, opts?: { persist?: boolean }): Promise<string | null>
}

export async function generateSessionTitle(
  sessionId: string,
  handle: Query | undefined,
  description: string
): Promise<string | null> {
  const h = handle as unknown as TitleHandle | undefined
  if (!h?.generateSessionTitle) return null
  try {
    const title = (await h.generateSessionTitle(description, { persist: true }))?.trim()
    if (!title) return null
    tlog.info(`[${sessionId.slice(0, 8)}] session title generated (persisted):`, title)
    return title
  } catch (e) {
    tlog.warn(
      `[${sessionId.slice(0, 8)}] generateSessionTitle failed: ${e instanceof Error ? e.message : String(e)}`
    )
    return null
  }
}
