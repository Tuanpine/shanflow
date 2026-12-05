// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { trace } from './components/lib/trace'

const log = trace('app')

export const MC_DEFAULT_PCT = 0
export const MC_MAX_PCT = 100

export const MC_SLIDER_STEP_PCT = 5

export function applyMutedContrast(pct: number): void {
  log('muted-contrast-applied', { pct })
  const root = document.documentElement.style
  if (pct === MC_DEFAULT_PCT) root.removeProperty('--muted-text-contrast')
  else root.setProperty('--muted-text-contrast', `${pct}%`)
}
