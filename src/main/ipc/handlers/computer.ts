// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ComputerPermission } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

const PERMISSIONS: ReadonlySet<ComputerPermission> = new Set(['accessibility', 'screen'])

export function computerHandlers(ctx: HandlerContext): HandlersFor<'openComputerPermission'> {
  return {
    openComputerPermission: async (permission: ComputerPermission) => {
      if (PERMISSIONS.has(permission)) await ctx.computer?.openPermissionPane(permission)
    }
  }
}
