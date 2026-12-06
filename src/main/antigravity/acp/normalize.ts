// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent } from '@shared/protocol'
import { AgyNormalizer, type NormalizerCtx } from '../normalize'
import { autoCompactAt } from './compact'

export interface AcpNormalizerCtx extends NormalizerCtx {
  autoCompactRatio: number
}

export class AcpNormalizer extends AgyNormalizer {
  private lastFill: number | undefined

  public constructor(private readonly acpCtx: AcpNormalizerCtx) {
    super(acpCtx)
  }

  public get lastContextTokens(): number | undefined {
    return this.lastFill
  }

  public usageUpdate(used: number, size: number): AgentEvent[] {
    this.lastFill = used
    return [
      {
        type: 'usage',
        sessionId: this.acpCtx.sessionId,
        contextTokens: used,
        contextWindow: size,
        autoCompactAt: autoCompactAt(size, this.acpCtx.autoCompactRatio)
      }
    ]
  }
}
