// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UsageBatch } from '@shared/protocol'

export type UsageSendResult = 'sent' | 'retry' | 'reject'

export interface UsageTransport {
  send(batch: UsageBatch): Promise<UsageSendResult>
}
