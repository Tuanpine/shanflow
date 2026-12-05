// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { framesContaining } from '../transcript'

interface EffortFrame {
  type?: unknown
  effort?: unknown
}

interface CompactBoundaryFrame {
  subtype?: unknown
  compactMetadata?: { preTokens?: unknown; postTokens?: unknown; cumulativeDroppedTokens?: unknown }
}

export function latestEffort(raw: string): string | undefined {
  for (const frame of framesContaining(raw.split('\n').reverse(), '"effort"')) {
    const { type, effort }: EffortFrame = frame
    if (type === 'assistant' && typeof effort === 'string') return effort
  }
  return undefined
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

export function droppedByCompaction(raw: string): number {
  let dropped = 0
  for (const frame of framesContaining(raw.split('\n'), '"compact_boundary"')) {
    const { subtype, compactMetadata: meta }: CompactBoundaryFrame = frame
    if (subtype !== 'compact_boundary' || !meta) continue
    dropped =
      typeof meta.cumulativeDroppedTokens === 'number'
        ? meta.cumulativeDroppedTokens
        : dropped + Math.max(0, num(meta.preTokens) - num(meta.postTokens))
  }
  return dropped
}
