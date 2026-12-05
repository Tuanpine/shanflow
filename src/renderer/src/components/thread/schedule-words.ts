// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { formatClock } from '@shared/schedule-time'

const CLIP_AT = 20

export function clockRun(times: readonly number[]): string {
  const clocks = times.map(formatClock)
  return clocks.map((c, i) => (clocks[i + 1]?.slice(-2) === c.slice(-2) ? c.slice(0, -3) : c)).join(' · ')
}

export function clipPrompt(prompt: string): string {
  const line = prompt.trim().split('\n')[0]?.trim() ?? ''
  if (line.length <= CLIP_AT) return line
  const cut = line.lastIndexOf(' ', CLIP_AT)
  return `${line.slice(0, cut > 0 ? cut : CLIP_AT).replace(/[\s.,;:!?]+$/, '')}…`
}
