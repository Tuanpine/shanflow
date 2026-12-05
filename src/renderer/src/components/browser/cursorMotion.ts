// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface Point {
  x: number
  y: number
}

const GLIDE_BASE_MS = 200
const GLIDE_MS_PER_PX = 0.6
const GLIDE_MAX_MS = 600
export const PRESS_DIP_MS = 90

export function glideMs(from: Point, to: Point): number {
  return Math.min(GLIDE_MAX_MS, GLIDE_BASE_MS + GLIDE_MS_PER_PX * Math.hypot(to.x - from.x, to.y - from.y))
}

export function nextMove(from: Point | null, to: Point, reduced: boolean): { ms: number; ack: 'frame' | 'now' | 'arrival' } {
  if (!from) return { ms: 0, ack: 'frame' }
  if (reduced) return { ms: 0, ack: 'now' }
  return { ms: glideMs(from, to), ack: 'arrival' }
}
