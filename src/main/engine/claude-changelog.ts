// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { net } from 'electron'
import { logger } from '../platform/logger'

const CHANGELOG = 'https://raw.githubusercontent.com/anthropics/claude-code/refs/heads/main/CHANGELOG.md'

const log = logger('engine/changelog')

export async function fetchClaudeChangelog(): Promise<string | null> {
  try {
    const res = await net.fetch(CHANGELOG, { signal: AbortSignal.timeout(8000) })
    return res.ok ? await res.text() : null
  } catch (err) {
    log.warn(`changelog fetch failed: ${err instanceof Error ? err.message : String(err)}`)
    return null
  }
}
