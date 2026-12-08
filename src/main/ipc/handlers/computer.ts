// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import type { ComputerPermission } from '@shared/protocol'
import type { HandlerContext, HandlersFor } from '../handler-context'

const PERMISSIONS: ReadonlySet<ComputerPermission> = new Set(['accessibility', 'screen'])

export function computerHandlers(ctx: HandlerContext): HandlersFor<'openComputerPermission' | 'quitAndReopen'> {
  return {
    openComputerPermission: async (permission: ComputerPermission) => {
      if (PERMISSIONS.has(permission)) await ctx.computer?.openPermissionPane(permission)
    },
    quitAndReopen: async () => {
      ctx.quit.reopenAfter()
      app.quit()
    }
  }
}
