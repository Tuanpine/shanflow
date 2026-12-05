// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HeadroomPolicy } from './limit-reading'

const CLAUDE_MAX_HEADROOM_PCT = 3
const CLAUDE_HEADROOM_PCT = 15
const CODEX_HEADROOM_PCT = 5

export const nearLimitHeadroom: HeadroomPolicy = (engine, plan) => {
  if (engine === 'codex') return CODEX_HEADROOM_PCT
  return plan === 'max' ? CLAUDE_MAX_HEADROOM_PCT : CLAUDE_HEADROOM_PCT
}
