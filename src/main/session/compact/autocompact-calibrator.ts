// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { AUTO_COMPACT_BUFFER } from '@shared/protocol'

const MAX_HEADROOM_FRACTION = 0.5

export class AutoCompactCalibrator {
  private headroom = AUTO_COMPACT_BUFFER

  windowFor(ceiling: number, modelWindow?: number): number {
    const w = ceiling + this.headroom
    return modelWindow && modelWindow > 0 ? Math.min(w, modelWindow) : w
  }

  observe(threshold: number, effectiveWindow: number): void {
    if (effectiveWindow <= 0 || threshold <= 0) return
    const headroom = effectiveWindow - threshold
    if (headroom >= 0 && headroom <= MAX_HEADROOM_FRACTION * effectiveWindow) this.headroom = headroom
  }
}
