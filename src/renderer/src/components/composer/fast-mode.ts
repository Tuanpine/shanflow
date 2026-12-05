// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { useStore } from '../../store'
import { listedModel } from '../lib/model-label'
import { pillModel } from './engine-models'

type AppState = ReturnType<typeof useStore.getState>

export function fastOffered(s: AppState): boolean {
  if (!s.activeId) return false
  const model = listedModel(pillModel(s), s.supportedModels)
  return !!s.supportedModels.find((m) => m.value === model)?.supportsFastMode
}

export function fastOn(s: AppState): boolean {
  return !!s.activeId && !!s.effectiveOptions(s.activeId).fastMode
}

export function toggleFast(s: AppState): void {
  s.setSessionOption(s.activeId!, fastOn(s) ? { fastMode: null } : { fastMode: true })
}
