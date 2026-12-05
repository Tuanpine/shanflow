// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserZoomStep } from '@shared/protocol'

export const ZOOM_LEVELS: readonly number[] = [0.5, 2 / 3, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]
const SLACK = 0.001

export function nextZoom(now: number, step: BrowserZoomStep): number {
  if (step === 'reset') return 1
  if (step === 'in') return ZOOM_LEVELS.find((z) => z > now + SLACK) ?? ZOOM_LEVELS[ZOOM_LEVELS.length - 1]!
  return ZOOM_LEVELS.findLast((z) => z < now - SLACK) ?? ZOOM_LEVELS[0]!
}
