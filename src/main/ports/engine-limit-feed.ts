// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineLimits, EngineLimitWindow } from '@shared/protocol'

export interface EngineLimitFeed {
  limits(): Promise<EngineLimits | null>
  onLimits(listener: (limits: EngineLimits) => void): () => void
  onPlanWall(listener: (windows: EngineLimitWindow[]) => void): () => void
}
