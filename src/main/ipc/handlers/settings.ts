// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { AUTO_COMPACT_CEILING_FLOOR } from '@shared/protocol'
import { logger } from '../../platform/logger'
import type { HandlerContext, HandlersFor } from '../handler-context'

const slog = logger('ipc/settings')

function withoutIllegalCeiling<T extends { autoCompactCeiling?: number | null }>(patch: T, scope: string): T {
  const n = patch.autoCompactCeiling
  if (typeof n !== 'number' || n === 0 || n >= AUTO_COMPACT_CEILING_FLOOR) return patch
  slog.warn(`${scope}: rejected autoCompactCeiling=${n} (below the ${AUTO_COMPACT_CEILING_FLOOR} floor)`)
  const { autoCompactCeiling: _rejected, ...rest } = patch
  return rest as T
}

export function settingsHandlers(
  ctx: HandlerContext
): HandlersFor<'getSettings' | 'saveSettings' | 'saveProjectSettings' | 'saveSessionOptions' | 'saveSessionOrder'> {
  return {
    getSettings: () => ctx.settingsStore.getSettings(),
    saveSettings: (raw) => {
      const { codexBinaryPath: dropped, ...patch } = raw
      if (dropped !== undefined) slog.warn('app: dropped codexBinaryPath (only the Engines dialog sets it)')
      const settings = withoutIllegalCeiling(patch, 'app')
      const next = ctx.settingsStore.saveSettings(settings)
      if ('autoCompactCeiling' in settings) ctx.manager.engine.autoCompactCeilingChanged()
      if ('autoCompactIdle' in settings) ctx.manager.engine.reArmAllAutoCompact()
      ctx.reconcileLocalHistory()
      return next
    },
    saveProjectSettings: (projectId: string, raw) => {
      const patch = withoutIllegalCeiling(raw, `project ${projectId}`)
      ctx.settingsStore.saveProjectSettings(projectId, patch)
      if ('autoCompactCeiling' in patch) ctx.manager.engine.autoCompactCeilingChanged({ projectId })
      if ('autoCompactIdle' in patch) ctx.manager.engine.reArmAllAutoCompact()
      ctx.reconcileLocalHistory()
    },
    saveSessionOptions: (sessionId: string, raw) => {
      const patch = withoutIllegalCeiling(raw, `session ${sessionId}`)
      ctx.settingsStore.saveSessionOptions(sessionId, patch)
      if ('autoCompactCeiling' in patch) ctx.manager.engine.autoCompactCeilingChanged({ sessionId })
      if ('autoCompactIdle' in patch) ctx.manager.engine.reArmAutoCompact(sessionId)
    },
    saveSessionOrder: (projectId: string, orderedIds: string[]) => {
      ctx.sessionStore.saveSessionOrder(projectId, orderedIds)
    }
  }
}
