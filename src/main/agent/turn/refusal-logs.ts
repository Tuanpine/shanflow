// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SdkMessage } from '../messages'
import { logger } from '../../platform/logger'

const rlog = logger('agent/turn')

export function logRefusalFallback(sessionId: string, msg: SdkMessage): void {
  const m = msg as {
    original_model?: string
    fallback_model?: string
    api_refusal_category?: string | null
    retracted_message_uuids?: string[]
  }
  rlog.warn(
    `[${sessionId.slice(0, 8)}] model refusal → fallback ${m.original_model ?? '?'}→${m.fallback_model ?? '?'} category=${m.api_refusal_category ?? '?'} retracted=${m.retracted_message_uuids?.length ?? 0} (refused partial evicted via assistant.retracted)`
  )
}

export function logRefusalNoFallback(sessionId: string, msg: SdkMessage): void {
  const m = msg as { original_model?: string; api_refusal_category?: string | null }
  rlog.warn(
    `[${sessionId.slice(0, 8)}] model refusal (no fallback) model=${m.original_model ?? '?'} category=${m.api_refusal_category ?? '?'} — turn ends; surfaced via the terminal result/error path`
  )
}
