// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ModelId } from '@shared/protocol'

export interface ProviderPort {
  envForSession(sessionId: string, model: ModelId): Record<string, string>
  releaseSession(sessionId: string): void
}
