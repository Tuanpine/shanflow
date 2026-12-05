// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Query } from '@anthropic-ai/claude-agent-sdk'
import type { CancelSteer } from './steer-registry'

interface CancelAsyncCapable {
  cancelAsyncMessage(messageUuid: string): Promise<boolean>
}

export function steerCanceller(handle: Query | undefined): CancelSteer | undefined {
  const h = handle as unknown as Partial<CancelAsyncCapable> | undefined
  if (!h || typeof h.cancelAsyncMessage !== 'function') return undefined
  const cancel = h as CancelAsyncCapable
  return (uuid) => cancel.cancelAsyncMessage(uuid)
}
