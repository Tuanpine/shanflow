// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HandlerContext, HandlersFor } from '../handler-context'

export function toolWindowHandlers(
  ctx: HandlerContext
): HandlersFor<'placeTool' | 'pressToolWindow' | 'toMainWindow' | 'getToolWindows' | 'toolWindowReady'> {
  const registry = ctx.toolWindows
  return {
    placeTool: (tool, scope, placement, sender) => registry.placeTool(tool, scope, placement, sender?.id),
    pressToolWindow: (tool, back, sender) => registry.pressToolWindow(tool, back, sender?.id),
    toMainWindow: (act) => registry.toMainWindow(act),
    getToolWindows: () => registry.getToolWindows(),
    toolWindowReady: (sender) => {
      if (sender) registry.toolWindowReady(sender.id)
    }
  }
}
